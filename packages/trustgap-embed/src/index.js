import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { TrustgapWidget } from './TrustgapWidget.jsx';
import './embed.css';

export { TrustgapWidget };

/**
 * Public vanilla JS API:
 * const widget = createTrustgapWidget({ target, apiBaseUrl, theme, mode, onAnalysisComplete });
 * widget.mount();
 * widget.destroy();
 */
export function createTrustgapWidget(options = {}) {
  const { target, ...widgetProps } = options;
  let root = null;
  let mounted = false;

  return {
    mount() {
      if (!target) {
        throw new Error('createTrustgapWidget requires a valid DOM target element.');
      }
      if (!mounted) {
        root = createRoot(target);
        root.render(createElement(TrustgapWidget, widgetProps));
        mounted = true;
      }
    },
    update(nextOptions = {}) {
      if (mounted && root) {
        root.render(createElement(TrustgapWidget, { ...widgetProps, ...nextOptions }));
      }
    },
    destroy() {
      if (mounted && root) {
        root.unmount();
        root = null;
        mounted = false;
      }
    },
  };
}

/**
 * Origin-validated postMessage helper for iframe embedding.
 */
export function createTrustgapIframeBridge({ iframeElement, allowedOrigin, onAnalysisComplete }) {
  if (!allowedOrigin || allowedOrigin === '*') {
    throw new Error('An explicit allowedOrigin must be provided for iframe bridge security.');
  }

  const handler = (event) => {
    if (event.origin !== allowedOrigin) {
      return;
    }
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'TRUSTGAP_ANALYSIS_COMPLETE' && onAnalysisComplete) {
      onAnalysisComplete(msg.payload);
    }
  };

  window.addEventListener('message', handler);

  return {
    configure(configPayload) {
      if (iframeElement && iframeElement.contentWindow) {
        iframeElement.contentWindow.postMessage(
          { type: 'TRUSTGAP_CONFIGURE', payload: configPayload },
          allowedOrigin
        );
      }
    },
    destroy() {
      window.removeEventListener('message', handler);
    },
  };
}

/**
 * Registers <trustgap-widget> Custom Element / Web Component.
 */
export function registerTrustgapWebComponent(tagName = 'trustgap-widget') {
  if (typeof window === 'undefined' || !window.customElements) return;
  if (window.customElements.get(tagName)) return;

  class TrustgapElement extends HTMLElement {
    constructor() {
      super();
      this._widget = null;
    }

    connectedCallback() {
      const container = document.createElement('div');
      this.appendChild(container);
      this._widget = createTrustgapWidget({
        target: container,
        apiBaseUrl: this.getAttribute('api-base-url') || 'http://localhost:8080',
        theme: this.getAttribute('theme') || 'dark',
        mode: this.getAttribute('mode') || 'compact',
        fullAppUrl: this.getAttribute('full-app-url') || '',
      });
      this._widget.mount();
    }

    disconnectedCallback() {
      if (this._widget) {
        this._widget.destroy();
        this._widget = null;
      }
    }
  }

  window.customElements.define(tagName, TrustgapElement);
}
