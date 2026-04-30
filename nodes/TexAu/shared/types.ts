import type { IDataObject, IHttpRequestMethods, INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export type TexAuAuthType = 'apiKey' | 'none';
export type TexAuFieldType = 'string' | 'number' | 'options' | 'booleanOptions' | 'json';
export type TexAuFieldLocation = 'body' | 'query' | 'path';

export interface TexAuFieldDefinition {
	name: string;
	displayName: string;
	type: TexAuFieldType;
	location: TexAuFieldLocation;
	description?: string;
	required?: boolean;
	default: boolean | number | string;
	options?: INodePropertyOptions[];
	placeholder?: string;
	key?: string;
	rows?: number;
	alwaysSend?: boolean;
	typeOptions?: INodeProperties['typeOptions'];
}

export interface TexAuOperationDefinition {
	value: string;
	name: string;
	description: string;
	method: IHttpRequestMethods;
	path: string;
	auth: TexAuAuthType;
	fields: TexAuFieldDefinition[];
	validate?: (values: IDataObject) => void;
	buildBody?: (values: IDataObject) => IDataObject | undefined;
	buildQuery?: (values: IDataObject) => IDataObject | undefined;
}

export interface TexAuNodeDefinition {
	displayName: string;
	name: string;
	description: string;
	resourceName: string;
	resourceValue: string;
	operations: TexAuOperationDefinition[];
}

export interface TexAuRequestConfig {
	auth: TexAuAuthType;
	method: IHttpRequestMethods;
	path: string;
	body?: IDataObject;
	qs?: IDataObject;
}

export type TexAuParameterValues = Record<string, unknown>;

export type TexAuNodeProperty = INodeProperties;
