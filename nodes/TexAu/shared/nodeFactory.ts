import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeProperties,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { responseToExecutionData, texauApiRequest } from './transport';
import type {
	TexAuFieldDefinition,
	TexAuNodeDefinition,
	TexAuOperationDefinition,
	TexAuParameterValues,
	TexAuRequestConfig,
} from './types';

export function createTexAuNodeDescription(definition: TexAuNodeDefinition): INodeTypeDescription {
	return {
		displayName: definition.displayName,
		name: definition.name,
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["texauOperation"]}}',
		description: definition.description,
		defaults: {
			name: '={{$parameter["texauOperation"] + " " + $parameter["texauResource"]}}',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'texAuApi',
				required: false,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'texauResource',
				type: 'options',
				default: '',
				noDataExpression: true,
				description: 'TexAu endpoint group exposed by this node',
				options: [
					{
						name: definition.resourceName,
						value: definition.resourceValue,
						description: definition.description,
					},
				],
			},
			{
				displayName: 'Operation',
				name: 'texauOperation',
				type: 'options',
				default: '',
				noDataExpression: true,
				description: 'TexAu operation to execute',
				options: definition.operations.map((operation) => ({
					name: operation.name,
					value: operation.name,
					description: operation.description,
				})),
			},
			...definition.operations.flatMap((operation) =>
				operation.fields.map((field) => toNodeProperty(definition.resourceValue, operation.name, field)),
			),
		],
	};
}

export function createTexAuEndpointNodeDescription(
	definition: TexAuNodeDefinition,
	operation: TexAuOperationDefinition,
): INodeTypeDescription {
	return {
		displayName: `TexAu ${operation.name}`,
		name: `texAu${operation.value.charAt(0).toUpperCase()}${operation.value.slice(1)}`,
		group: ['input'],
		version: 1,
		subtitle: `=${JSON.stringify(definition.resourceName)}`,
		description: `${operation.description} (${definition.resourceName})`,
		defaults: {
			name: `TexAu ${operation.name}`,
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials:
			operation.auth === 'apiKey'
				? [
						{
							name: 'texAuApi',
							required: true,
						},
					]
				: [],
		properties: operation.fields.map((field) => toStandaloneNodeProperty(field)),
	};
}

export async function executeTexAuNode(
	this: IExecuteFunctions,
	definition: TexAuNodeDefinition,
): Promise<INodeExecutionData[][]> {
	const items = this.getInputData();
	const returnData: INodeExecutionData[] = [];

	for (let itemIndex = 0; itemIndex < items.length; itemIndex += 1) {
		try {
			const operationName = this.getNodeParameter('texauOperation', itemIndex) as string;
			const operation = definition.operations.find((entry) => entry.name === operationName);

			if (operation === undefined) {
				throw new NodeOperationError(this.getNode(), `Unsupported TexAu operation: ${operationName}`, {
					itemIndex,
				});
			}

			const values = getOperationValues.call(this, itemIndex, operation);
			operation.validate?.(values as IDataObject);

			const request = buildRequest(operation, values);
			const response = await texauApiRequest.call(this, itemIndex, request);
			returnData.push(...responseToExecutionData(response, itemIndex));
		} catch (error) {
			if (this.continueOnFail()) {
				returnData.push({
					json: {
						error: error instanceof Error ? error.message : 'Unknown error',
						resource: definition.resourceValue,
						operation: this.getNodeParameter('texauOperation', itemIndex),
					},
					pairedItem: { item: itemIndex },
				});
				continue;
			}

			throw error;
		}
	}

	return [returnData];
}

export async function executeTexAuOperationNode(
	this: IExecuteFunctions,
	definition: TexAuNodeDefinition,
	operation: TexAuOperationDefinition,
): Promise<INodeExecutionData[][]> {
	const items = this.getInputData();
	const returnData: INodeExecutionData[] = [];

	for (let itemIndex = 0; itemIndex < items.length; itemIndex += 1) {
		try {
			const values = getOperationValues.call(this, itemIndex, operation);
			operation.validate?.(values as IDataObject);

			const request = buildRequest(operation, values);
			const response = await texauApiRequest.call(this, itemIndex, request);
			returnData.push(...responseToExecutionData(response, itemIndex));
		} catch (error) {
			if (this.continueOnFail()) {
				returnData.push({
					json: {
						error: error instanceof Error ? error.message : 'Unknown error',
						resource: definition.resourceValue,
						operation: operation.name,
					},
					pairedItem: { item: itemIndex },
				});
				continue;
			}

			throw error;
		}
	}

	return [returnData];
}

function toNodeProperty(
	resourceValue: string,
	operationValue: string,
	field: TexAuFieldDefinition,
): INodeProperties {
	const property: INodeProperties = {
		displayName: field.displayName,
		name: field.name,
		type: mapFieldType(field),
		default: field.default,
		description: field.description,
		required: field.required,
		displayOptions: {
			show: {
				texauResource: [resourceValue],
				texauOperation: [operationValue],
			},
		},
	};

	if (field.type === 'options' || field.type === 'booleanOptions') {
		property.options = field.options;
	}

	if (field.typeOptions !== undefined) {
		property.typeOptions = field.typeOptions;
	}

	if (field.type === 'json') {
		property.typeOptions = {
			...(property.typeOptions ?? {}),
			rows: field.rows ?? 6,
		};
		property.placeholder = field.placeholder ?? '{}';
	}

	return property;
}

function toStandaloneNodeProperty(field: TexAuFieldDefinition): INodeProperties {
	const property: INodeProperties = {
		displayName: field.displayName,
		name: field.name,
		type: mapFieldType(field),
		default: field.default,
		description: field.description,
		required: field.required,
	};

	if (field.type === 'options' || field.type === 'booleanOptions') {
		property.options = field.options;
	}

	if (field.typeOptions !== undefined) {
		property.typeOptions = field.typeOptions;
	}

	if (field.type === 'json') {
		property.typeOptions = {
			...(property.typeOptions ?? {}),
			rows: field.rows ?? 6,
		};
		property.placeholder = field.placeholder ?? '{}';
	}

	return property;
}

function mapFieldType(field: TexAuFieldDefinition): INodeProperties['type'] {
	if (field.type === 'json') {
		return 'string';
	}

	if (field.type === 'booleanOptions') {
		return 'options';
	}

	return field.type;
}

function getOperationValues(
	this: IExecuteFunctions,
	itemIndex: number,
	operation: TexAuOperationDefinition,
): TexAuParameterValues {
	const values: TexAuParameterValues = {};

	for (const field of operation.fields) {
		const rawValue = this.getNodeParameter(field.name, itemIndex);
		const parsedValue = parseFieldValue(field, rawValue);
		if (parsedValue !== undefined) {
			values[field.name] = parsedValue;
		}
	}

	return values;
}

function parseFieldValue(field: TexAuFieldDefinition, rawValue: unknown): unknown {
	if (field.type === 'json') {
		if (typeof rawValue !== 'string' || rawValue.trim() === '') {
			return undefined;
		}

		return JSON.parse(rawValue);
	}

	if (field.type === 'string' || field.type === 'options') {
		if (typeof rawValue !== 'string') {
			return rawValue;
		}

		if (rawValue.trim() === '') {
			return undefined;
		}

		return rawValue;
	}

	if (field.type === 'number') {
		return rawValue;
	}

	if (field.type === 'booleanOptions') {
		return rawValue === 'true';
	}

	return rawValue;
}

function buildRequest(
	operation: TexAuOperationDefinition,
	values: TexAuParameterValues,
): TexAuRequestConfig {
	const pathValues = collectFieldValues(operation.fields, values, 'path');
	const path = resolvePath(operation.path, pathValues);

	const queryValues = operation.buildQuery
		? operation.buildQuery(values as IDataObject)
		: collectFieldValues(operation.fields, values, 'query');

	const bodyValues = operation.buildBody
		? operation.buildBody(values as IDataObject)
		: collectFieldValues(operation.fields, values, 'body');

	const request: TexAuRequestConfig = {
		auth: operation.auth,
		method: operation.method,
		path,
	};

	if (hasKeys(queryValues)) {
		request.qs = queryValues;
	}

	if (hasKeys(bodyValues)) {
		request.body = bodyValues;
	}

	return request;
}

function collectFieldValues(
	fields: TexAuFieldDefinition[],
	values: TexAuParameterValues,
	location: 'body' | 'query' | 'path',
): IDataObject {
	const data: IDataObject = {};

	for (const field of fields) {
		if (field.location !== location) {
			continue;
		}

		const value = values[field.name];
		if (value === undefined) {
			continue;
		}

		data[field.key ?? field.name] = value;
	}

	return data;
}

function resolvePath(pathTemplate: string, pathValues: IDataObject): string {
	let path = pathTemplate;

	for (const [key, value] of Object.entries(pathValues)) {
		path = path.replace(`{${key}}`, encodeURIComponent(String(value)));
	}

	return path;
}

function hasKeys(value: IDataObject | undefined): value is IDataObject {
	return value !== undefined && Object.keys(value).length > 0;
}
