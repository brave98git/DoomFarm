const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);
config.watchFolders = Array.from(
  new Set([...(config.watchFolders || []), monorepoRoot]),
);
config.resolver.nodeModulesPaths = Array.from(
  new Set([
    ...(config.resolver.nodeModulesPaths || []),
    path.resolve(projectRoot, "node_modules"),
    path.resolve(monorepoRoot, "node_modules"),
  ]),
);
if (process.argv.includes("export:embed")) {
  config.server = {
    ...config.server,
    unstable_serverRoot: projectRoot,
  };
}

module.exports = config;
