/**
 * The embeddable script. Customers add:
 *   <script src="https://<app>/widget.js" data-assistant="<id>" defer></script>
 * It draws a launcher button and opens the chat in an iframe served by us,
 * so no customer data or API keys ever live on the customer's page.
 */
export function GET(req: Request) {
  const origin = process.env.APP_URL || new URL(req.url).origin;
  const js = `(function(){
  var s=document.currentScript;var id=s&&s.getAttribute('data-assistant');if(!id||!/^[0-9a-f-]{36}$/i.test(id))return;
  var color=(s.getAttribute('data-color')||'#3d4fd6').replace(/[^#0-9a-fA-F]/g,'');
  function fgOn(h){var c=[1,3,5].map(function(i){var x=parseInt(h.slice(i,i+2),16)/255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});var l=0.2126*c[0]+0.7152*c[1]+0.0722*c[2];return 1.05/(l+0.05)>=(l+0.05)/0.05?'#fff':'#000'}
  if(!/^#[0-9a-fA-F]{6}$/.test(color))color='#3d4fd6';
  var open=false;var frame=document.createElement('iframe');
  frame.src=${JSON.stringify(origin)}+'/embed/'+id;frame.title='Chat';
  frame.style.cssText='position:fixed;bottom:88px;right:20px;width:370px;max-width:calc(100vw - 40px);height:560px;max-height:calc(100vh - 120px);border:0;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.18);z-index:2147483646;display:none;background:#fff';
  var btn=document.createElement('button');btn.type='button';btn.setAttribute('aria-label','Open chat');btn.setAttribute('aria-expanded','false');
  btn.style.cssText='position:fixed;bottom:20px;right:20px;width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;z-index:2147483647;box-shadow:0 6px 20px rgba(0,0,0,.2);background:'+color;
  btn.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="'+fgOn(color)+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12v7H11l-3 3v-3H6z"/></svg>';
  btn.onclick=function(){open=!open;frame.style.display=open?'block':'none';btn.setAttribute('aria-label',open?'Close chat':'Open chat');btn.setAttribute('aria-expanded',String(open));};
  document.body.appendChild(frame);document.body.appendChild(btn);
})();`;
  return new Response(js, {
    headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
