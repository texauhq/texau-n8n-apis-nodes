import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class TexAuApi implements ICredentialType {
	name = 'texAuApi';

	displayName = 'TexAu API';

	icon: Icon = { light: 'file:../icons/texau.svg', dark: 'file:../icons/texau.dark.svg' };

	documentationUrl = 'https://texau.com';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Your TexAu API key used for authenticated TexAu V3 requests',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'x-api-key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://v3-api.texau.com/api/v1',
			url: '/my-endpoints',
			method: 'GET',
		},
	};
}
