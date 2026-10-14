import { appUrl } from '@/lib/email';

// The embeddable loader (APP_SPEC C17):
//   <script src="{APP_URL}/api/widget-script" data-business-id="…" data-widget-id="…"
//           data-position="bottom-right" data-color="#991b1b" data-agent-id="…"></script>
// It adds an iframe running /embed/widget (with microphone permission) in the
// page corner and grows it when the visitor opens the widget (and over the
// whole window while the AI shows a presentation). window.CallFlow
// .open() opens it from the host page.
export async function GET() {
  const origin = appUrl();
  const script = `(function () {
  if (window.__callFlowLoaded) return;
  window.__callFlowLoaded = true;
  var tag = document.currentScript || document.querySelector('script[src*="/api/widget-script"]');
  if (!tag) return;
  var origin = ${JSON.stringify(origin)};
  var d = tag.dataset;
  var params = new URLSearchParams();
  if (d.widgetId) params.set('w', d.widgetId);
  if (d.businessId) params.set('b', d.businessId);
  if (d.agentId) params.set('a', d.agentId);
  if (d.position) params.set('p', d.position);
  if (d.color) params.set('c', d.color);
  if (d.theme) params.set('t', d.theme);
  // Where the visitor came from, for the business's customer journey.
  var page = new URLSearchParams(window.location.search);
  var src = page.get('src') || page.get('utm_source');
  if (src) params.set('src', src);
  if (document.referrer) params.set('ref', document.referrer);
  var left = d.position === 'bottom-left';
  var frame = document.createElement('iframe');
  frame.src = origin + '/embed/widget?' + params.toString();
  frame.title = 'AI voice assistant';
  frame.setAttribute('allow', 'microphone; autoplay');
  frame.style.cssText = 'position:fixed;bottom:0;' + (left ? 'left:0;' : 'right:0;') +
    'width:96px;height:96px;border:0;background:transparent;color-scheme:normal;z-index:2147483000;';
  frame.setAttribute('allowtransparency', 'true');
  var isOpen = false;
  function size(open) {
    isOpen = open;
    var small = window.innerWidth < 420;
    frame.style.width = open ? (small ? '100vw' : '400px') : '96px';
    frame.style.height = open ? (small ? '100vh' : '600px') : '96px';
  }
  // The AI's presentations cover the whole window while they are open.
  function fullscreen(on) {
    if (!on) return size(isOpen);
    frame.style.width = '100vw';
    frame.style.height = '100vh';
  }
  window.addEventListener('message', function (event) {
    if (event.origin !== origin || event.source !== frame.contentWindow || !event.data) return;
    if (event.data.type === 'callflow:resize') size(Boolean(event.data.open));
    if (event.data.type === 'callflow:fullscreen') fullscreen(Boolean(event.data.on));
  });
  window.CallFlow = {
    open: function (tab) { frame.contentWindow && frame.contentWindow.postMessage({ type: 'callflow:open', tab: tab || 'call' }, origin); }
  };
  (document.body || document.documentElement).appendChild(frame);
})();
`;
  return new Response(script, {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
