import { cp, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';

const filesToCopy = ['icons/texau.svg', 'icons/texau.dark.svg', ...(await collectNodeJsonFiles('nodes'))];

for (const relativeFilePath of filesToCopy) {
	const destinationPath = path.join('dist', relativeFilePath);
	await mkdir(path.dirname(destinationPath), { recursive: true });
	await cp(relativeFilePath, destinationPath);
}

async function collectNodeJsonFiles(directoryPath) {
	const entries = await readdir(directoryPath, { withFileTypes: true });
	const files = [];

	for (const entry of entries) {
		const fullPath = path.join(directoryPath, entry.name);

		if (entry.isDirectory()) {
			files.push(...(await collectNodeJsonFiles(fullPath)));
			continue;
		}

		if (entry.isFile() && fullPath.endsWith('.node.json')) {
			files.push(fullPath);
		}
	}

	return files;
}
