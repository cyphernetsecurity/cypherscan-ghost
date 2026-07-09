# CypherScan Ghost

CypherScan Ghost helps protect Ghost CMS uploads by scanning files before they are stored.

It integrates directly with Ghost's storage adapter system and allows uploads to be validated through the CypherScan API before they become part of your content.

---

## Features

- Scan images before storage
- Scan media uploads
- Scan file uploads
- Malware detection
- Configurable fail-open / fail-closed behavior
- Local storage compatibility
- Detailed debug logging
- Simple configuration
- Lightweight integration

---

## Requirements

- Ghost CMS 6.x
- Node.js 20+
- A CypherScan API key

---

## Installation

Clone or install the adapter inside your Ghost installation:

```bash
content/adapters/storage/cypherscan
```

Configure Ghost to use the adapter for images, media and files.

Restart Ghost.

---

## Configuration

Example:

```json
{
  "storage": {
    "active": "cypherscan",

    "images": {
      "adapter": "cypherscan"
    },

    "media": {
      "adapter": "cypherscan"
    },

    "files": {
      "adapter": "cypherscan"
    },

    "cypherscan": {
      "apiKey": "YOUR_API_KEY",
      "apiBaseUrl": "https://cyphernetsecurity.com",
      "timeout": 30000,
      "failOpen": true,
      "debug": false
    }
  }
}
```

---

## How it works

```
Ghost Upload

        │

        ▼

CypherScan Storage Adapter

        │

        ▼

CypherScan API

        │

        ▼

Clean
        │
        ▼
Stored

or

Malicious
        │
        ▼
Blocked
```

---

## failOpen

When enabled:

- API unavailable → upload allowed.

When disabled:

- API unavailable → upload blocked.

---

## Debug logging

When `debug` is enabled, the adapter logs:

- file name
- MIME type
- file size
- verdict
- scan ID
- decision
- storage result

---

## Tested

Validated with:

- Clean image uploads
- Malware detection (EICAR)
- API unavailable (`failOpen=true`)
- API unavailable (`failOpen=false`)
- Local storage
- Ghost 6.49.x

---

## Roadmap

- Shared Pre-Upload Guard
- Decision Engine
- CypherAI Explain
- CypherAI Live
- Enterprise Policies

---

## License

MIT