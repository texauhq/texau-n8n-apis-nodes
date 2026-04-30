import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	INodeExecutionData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

import type { TexAuRequestConfig } from './types';

const BASE_URL = 'https://v3-api.texau.com/api/v1';

export async function texauApiRequest(
	this: IExecuteFunctions,
	index: number,
	request: TexAuRequestConfig,
): Promise<unknown> {
	const options: IHttpRequestOptions = {
		method: request.method,
		url: `${BASE_URL}${request.path}`,
		json: true,
	};

	if (request.body !== undefined) {
		options.body = request.body;
	}

	if (request.qs !== undefined) {
		options.qs = request.qs;
	}

	try {
		if (request.auth === 'none') {
			return await this.helpers.httpRequest(options);
		}

		return await this.helpers.httpRequestWithAuthentication.call(this, 'texAuApi', options);
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: index });
	}
}

export function responseToExecutionData(response: unknown, itemIndex: number): INodeExecutionData[] {
	if (Array.isArray(response)) {
		return response.map((entry) => ({
			json: isDataObject(entry) ? entry : { value: toJsonValue(entry) },
			pairedItem: { item: itemIndex },
		}));
	}

	return [
		{
			json: isDataObject(response) ? response : { value: toJsonValue(response) },
			pairedItem: { item: itemIndex },
		},
	];
}

function isDataObject(value: unknown): value is IDataObject {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toJsonValue(value: unknown): string | number | boolean | null {
	if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
		return value;
	}

	if (value === null || value === undefined) {
		return null;
	}

	return JSON.stringify(value);
}
