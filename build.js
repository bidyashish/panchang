const { build } = require('esbuild');
const fs = require('fs');
const { execFileSync } = require('child_process');

async function buildPackage() {
  try {
    // Clean dist directory
    if (fs.existsSync('dist')) {
      fs.rmSync('dist', { recursive: true, force: true });
    }
    fs.mkdirSync('dist', { recursive: true });

    console.log('🏗️  Building @bidyashish/panchang...');

    // Build CommonJS version (main entry point) - single compressed file
    await build({
      entryPoints: ['src/index.ts'],
      bundle: true,
      platform: 'node',
      target: 'node16',
      format: 'cjs',
      outfile: 'dist/index.js',
      minify: true,
      sourcemap: true,
      external: ['swisseph'], // Keep swisseph as external dependency
      treeShaking: true,
      metafile: true,
    });

    // Build ESM version - single compressed file
    await build({
      entryPoints: ['src/index.ts'],
      bundle: true,
      platform: 'node', 
      target: 'node16',
      format: 'esm',
      outfile: 'dist/index.mjs',
      minify: true,
      sourcemap: true,
      external: ['swisseph'],
      treeShaking: true,
      // The bundle uses require() for Node built-ins and the native swisseph addon,
      // and __dirname to locate the ephemeris files; ESM has neither by default.
      banner: {
        js: [
          "import { createRequire as __createRequire } from 'module';",
          "import { fileURLToPath as __fileURLToPath } from 'url';",
          "import { dirname as __pathDirname } from 'path';",
          "const require = __createRequire(import.meta.url);",
          "const __filename = __fileURLToPath(import.meta.url);",
          "const __dirname = __pathDirname(__filename);"
        ].join('\n')
      },
    });

    // Generate TypeScript declarations from the sources so they always match the real API
    console.log('📝 Generating TypeScript declarations...');
    execFileSync(
      process.execPath,
      [require.resolve('typescript/bin/tsc'), '-p', 'tsconfig.json', '--emitDeclarationOnly', '--declarationMap', 'false', '--sourceMap', 'false'],
      { stdio: 'inherit' }
    );

    // Ephemeris data files are published from ./ephe (see "files" in package.json)
    // and located at runtime relative to dist/, so they are not copied into dist/.

    // Build CLI script
    console.log('🔧 Building CLI script...');
    await build({
      entryPoints: ['src/cli.js'],
      bundle: true,
      platform: 'node',
      target: 'node16',
      format: 'cjs',
      outfile: 'dist/cli.js',
      minify: false, // Don't minify CLI for better error messages
      external: ['swisseph'],
      banner: {
        js: '#!/usr/bin/env node\n'
      }
    });

    // Make CLI executable
    fs.chmodSync('dist/cli.js', '755');

    // Get file sizes for reporting
    const cjsSize = Math.round(fs.statSync('dist/index.js').size / 1024);
    const esmSize = Math.round(fs.statSync('dist/index.mjs').size / 1024);

    console.log('✅ Build completed successfully!');
    console.log('📦 Generated files:');
    console.log(`  - dist/index.js (${cjsSize}KB, CommonJS, minified)`);
    console.log(`  - dist/index.mjs (${esmSize}KB, ESM, minified)`); 
    console.log('  - dist/index.d.ts (TypeScript declarations)');
    console.log('  - Source maps included');
    console.log('🎯 Single file bundle with tree-shaking applied');

  } catch (error) {
    console.error('❌ Build failed:', error);
    process.exit(1);
  }
}

buildPackage();
