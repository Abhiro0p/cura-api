# CuraEngine API Wrapper

A robust, production-grade REST API, Node.js SDK, and CLI tool for the [CuraEngine](https://github.com/Ultimaker/CuraEngine) 3D printing slicer.

## Features

- **REST API**: Asynchronous slicing jobs with progress tracking.
- **Node.js SDK**: Fluent client for easy integration into web applications.
- **CLI Tool**: `cura-slice` for command-line slicing via the API.
- **Job Queue**: Concurrency-controlled queue with status polling.
- **Profile Management**: JSON-based printer profiles with inheritance support.

## Installation

1.  **Clone the repository**:
    ```bash
    git clone <repository-url>
    cd curaApi
    npm install
    ```

2.  **Ensure CuraEngine is available**:
    -   Install it via your package manager (e.g., `sudo apt install cura-engine`).
    -   OR provide the path to the binary in `.env`.

3.  **Configure Environment**:
    ```bash
    cp .env.example .env
    # Edit .env and set CURA_ENGINE_PATH and CURA_DEFINITIONS_PATH
    ```

## Usage

### API Server
```bash
npm start
```

### Node.js SDK
```javascript
const CuraClient = require('./sdk');
const client = new CuraClient('http://localhost:3000');

async function slice() {
  const jobId = await client.slice('model.stl', {
    profile: 'generic_fdm',
    layer_height: 0.15
  });
  
  const result = await client.waitForJob(jobId);
  await client.downloadGcode(jobId, 'output.gcode');
}
```

### CLI Tool
```bash
# Slicing a model via the API
node cli/index.js -l cube.stl -o cube.gcode
```

## API Documentation

For a full endpoint specification, see [API.md](./API.md).

### Quick Reference:
- `POST /api/slice`: Submit model for slicing.
- `GET /api/jobs/:id`: Check status and progress.
- `GET /api/jobs/:id/download`: Download G-code.
- `GET /api/profiles`: List printer profiles.

## Troubleshooting

### Missing Settings Error
If you see `Trying to retrieve setting with no value given`, it means the standalone CuraEngine requires that setting to be explicitly defined. Update your profile in `profiles/` to include the missing key.

### Binary Dependencies
If using the AppImage, ensure all shared libraries are matched. Use the included `cura-engine-wrapper.sh` as a template for setting `LD_LIBRARY_PATH`.

## Verification
Run the full test suite (Unit + E2E) to confirm everything is working:
```bash
npm test
```

## License
MIT
