# @trustgap/embed

Independently embeddable TRUSTGAP evidence triage widget for external websites and portals.

## Features

- Submit URLs, messages, documents/screenshots, and QR code images to your TRUSTGAP Rust API.
- Displays risk level, analytical confidence, and findings without exposing private API keys in browser code.
- Scoped `.tgw-*` CSS classes with zero global selectors (`body`/`html` untouched).
- Supports Vanilla JS, React, Web Component (`<trustgap-widget>`), and origin-verified `iframe` `postMessage`.

## 1. Plain JavaScript Integration

```js
import { createTrustgapWidget } from '@trustgap/embed';
import '@trustgap/embed/src/embed.css';

const widget = createTrustgapWidget({
  target: document.getElementById('trustgap-root'),
  apiBaseUrl: 'https://api.example.com',
  theme: 'light',
  mode: 'compact',
  fullAppUrl: 'https://trustgap.example.com',
  onAnalysisComplete: (result) => {
    console.log('TRUSTGAP result:', result);
  },
});

widget.mount();
// Later: widget.destroy();
```

## 2. React Integration

```jsx
import { TrustgapWidget } from '@trustgap/embed';

export function PartnerPortal() {
  return (
    <TrustgapWidget
      apiBaseUrl="https://api.example.com"
      theme="dark"
      mode="full"
      onAnalysisComplete={(result) => console.log(result)}
    />
  );
}
```

## 3. Web Component Integration

```html
<script type="module">
  import { registerTrustgapWebComponent } from '@trustgap/embed';
  registerTrustgapWebComponent();
</script>

<trustgap-widget
  api-base-url="https://api.example.com"
  theme="light"
  mode="compact"
></trustgap-widget>
```

## 4. iframe + Origin-Validated postMessage Integration

```js
import { createTrustgapIframeBridge } from '@trustgap/embed';

const bridge = createTrustgapIframeBridge({
  iframeElement: document.getElementById('trustgap-frame'),
  allowedOrigin: 'https://trustgap.example.com',
  onAnalysisComplete: (result) => console.log(result),
});
```

## Configuration Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `target` | `HTMLElement` | required (`createTrustgapWidget`) | Container DOM element |
| `apiBaseUrl` | `string` | `http://localhost:8080` | Base URL of your TRUSTGAP Rust API |
| `theme` | `'dark' \| 'light'` | `'dark'` | Color theme |
| `mode` | `'compact' \| 'full'` | `'compact'` | Display density |
| `defaultEntry` | `'url' \| 'message' \| 'file' \| 'qr'` | `'url'` | Initial active submission tab |
| `fullAppUrl` | `string` | `''` | Optional base URL for opening the full investigation console |
| `onAnalysisComplete` | `(result) => void` | `undefined` | Callback invoked when analysis completes |
