import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputRoot = path.join(sourceRoot, "_site");
const revision = process.env.GITHUB_SHA?.slice(0, 12) || "local";
const versionableExtension = /\.(?:html|css|js|json|svg|webmanifest|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf)(?:[?#]|$)/i;
const fingerprints = new Map();
const processing = new Set();

function isExternal(url) {
	return /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(url);
}

function versionedUrl(url, fingerprint) {
	const hashIndex = url.indexOf("#");
	const hash = hashIndex === -1 ? "" : url.slice(hashIndex);
	const withoutHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
	const queryIndex = withoutHash.indexOf("?");
	const pathname = queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
	const query = queryIndex === -1 ? "" : withoutHash.slice(queryIndex + 1);
	const parameters = query.split("&").filter((parameter) => parameter && !/^v=/i.test(parameter));
	parameters.push(`v=${fingerprint}`);
	return `${pathname}?${parameters.join("&")}${hash}`;
}

function findLocalFile(url, sourcePath) {
	const pathname = decodeURIComponent(url.split(/[?#]/, 1)[0]);
	const candidates = [
		path.resolve(path.dirname(sourcePath), pathname),
		path.resolve(outputRoot, pathname.replace(/^[/\\]+/, ""))
	];
	return candidates.find((candidate) => existsSync(candidate) && statSync(candidate).isFile());
}

function addVersion(url, sourcePath) {
	if (!url || url.startsWith("data:") || url.startsWith("#")) return url;
	if (isExternal(url)) return url;
	if (!versionableExtension.test(url)) return url;
	if (/\.html(?:[?#]|$)/i.test(url)) return url;
	const localFile = findLocalFile(url, sourcePath);
	return localFile ? versionedUrl(url, fingerprint(localFile)) : url;
}

function versionTextReferences(filePath, content) {
	const extension = path.extname(filePath);
	if (extension === ".html") {
		content = content.replace(/\b(href|src|poster)=(")([^"]*)"/gi, (match, attribute, quote, url) =>
			`${attribute}=${quote}${addVersion(url, filePath)}${quote}`);
	}

	if (extension === ".css") {
		content = content.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (match, quote, url) =>
			`url(${quote}${addVersion(url.trim(), filePath)}${quote})`);
	}

	if (extension === ".js") {
		content = content.replace(/(\b(?:from\s*|import\s*)["'])(\.{1,2}\/[^"']+)(["'])/g, (match, prefix, url, suffix) =>
			`${prefix}${addVersion(url, filePath)}${suffix}`);
		content = content.replace(/(new URL\(\s*["'])([^"']+)(["']\s*,)/g, (match, prefix, url, suffix) => {
			const targetUrl = /(?:^|\/)service-worker\.js(?:[?#]|$)/i.test(url)
				? versionedUrl(url, revision)
				: addVersion(url, filePath);
			return `${prefix}${targetUrl}${suffix}`;
		});
	}

	return content;
}

function versionJsonReferences(value, sourcePath, key = "") {
	if (Array.isArray(value)) return value.map((item) => versionJsonReferences(item, sourcePath));
	if (value && typeof value === "object") {
		return Object.fromEntries(Object.entries(value).map(([childKey, childValue]) => [
			childKey,
			versionJsonReferences(childValue, sourcePath, childKey)
		]));
	}
	if (typeof value === "string" && ["imagen", "src", "start_url"].includes(key)) {
		return addVersion(value, sourcePath);
	}
	return value;
}

function visitFiles(directory, callback) {
	for (const entry of readdirSync(directory)) {
		const filePath = path.join(directory, entry);
		if (statSync(filePath).isDirectory()) visitFiles(filePath, callback);
		else callback(filePath);
	}
}

function fingerprint(filePath) {
	if (fingerprints.has(filePath)) return fingerprints.get(filePath);
	if (processing.has(filePath)) throw new Error(`Circular asset reference found in ${path.relative(outputRoot, filePath)}.`);
	processing.add(filePath);

	const extension = path.extname(filePath);
	let content = readFileSync(filePath, "utf8");
	if (extension === ".json" || extension === ".webmanifest") {
		const data = JSON.parse(content);
		content = `${JSON.stringify(versionJsonReferences(data, filePath), null, "\t")}\n`;
	} else if (/\.(?:html|css|js)$/i.test(filePath)) {
		content = versionTextReferences(filePath, content);
	}

	writeFileSync(filePath, content);
	const hash = createHash("sha256").update(content).digest("hex").slice(0, 12);
	fingerprints.set(filePath, hash);
	processing.delete(filePath);
	return hash;
}

rmSync(outputRoot, { recursive: true, force: true });
mkdirSync(outputRoot, { recursive: true });
cpSync(sourceRoot, outputRoot, {
	recursive: true,
	filter(sourcePath) {
		const relativePath = path.relative(sourceRoot, sourcePath);
		if (!relativePath) return true;
		const firstSegment = relativePath.split(path.sep)[0];
		return ![".git", ".github", "node_modules", "scripts", "_site"].includes(firstSegment)
			&& path.basename(sourcePath) !== "README.md";
	}
});

const serviceWorkerPath = path.join(outputRoot, "service-worker.js");
if (!existsSync(serviceWorkerPath)) throw new Error("Missing service-worker.js.");
const serviceWorker = readFileSync(serviceWorkerPath, "utf8");
const appFilesMatch = serviceWorker.match(/const APP_FILES = \[([\s\S]*?)\];/);
if (!appFilesMatch) throw new Error("Could not read the service worker's APP_FILES list.");
const appFiles = [...appFilesMatch[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const assetVersions = Object.fromEntries(appFiles.map((assetPath) => {
	const filePath = path.join(outputRoot, assetPath);
	if (!existsSync(filePath) || !statSync(filePath).isFile()) throw new Error(`Missing precached file: ${assetPath}`);
	return [assetPath, fingerprint(filePath)];
}));
const updatedServiceWorker = serviceWorker.replace("const ASSET_VERSIONS = {};", `const ASSET_VERSIONS = ${JSON.stringify(assetVersions)};`);
if (updatedServiceWorker === serviceWorker) throw new Error("Could not inject asset versions into the service worker.");
writeFileSync(serviceWorkerPath, updatedServiceWorker);

visitFiles(outputRoot, (filePath) => {
	if (!fingerprints.has(filePath) && /\.(?:html|css|js|json|webmanifest)$/i.test(filePath)) fingerprint(filePath);
});

console.log(`Built Dolca revision ${revision} with content-fingerprinted assets in ${outputRoot}`);
