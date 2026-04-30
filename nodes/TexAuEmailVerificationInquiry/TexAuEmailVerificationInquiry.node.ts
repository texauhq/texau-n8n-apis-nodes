import type { IExecuteFunctions, INodeType, INodeTypeDescription } from 'n8n-workflow';
import { createTexAuEndpointNodeDescription, executeTexAuOperationNode } from '../TexAu/shared/nodeFactory';
import { texauNodeDefinitions } from '../TexAu/shared/operations';
const definition = texauNodeDefinitions.find((entry) => entry.name === 'texAuEmail')!;
const operation = definition.operations.find((entry) => entry.value === 'emailVerificationInquiry')!;
export class TexAuEmailVerificationInquiry implements INodeType {
	description: INodeTypeDescription = {
		icon: { light: 'file:../../icons/texau.svg', dark: 'file:../../icons/texau.dark.svg' },
		subtitle: `=${JSON.stringify(definition.resourceName)}`,
		usableAsTool: true,
		...createTexAuEndpointNodeDescription(definition, operation),
	};
	async execute(this: IExecuteFunctions) {
		try {
			return await executeTexAuOperationNode.call(this, definition, operation);
		} catch (error) {
			if (this.continueOnFail()) {
				return [[{ json: { error: error instanceof Error ? error.message : 'Unknown error' }, pairedItem: { item: 0 } }]];
			}
			throw error;
		}
	}
}
