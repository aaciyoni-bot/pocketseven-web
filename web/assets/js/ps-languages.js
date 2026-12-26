// PocketSeven UI only. Storage, event payloads, names and chat stay in their original form.
window.PSLanguage = (() => {
  'use strict';
  const h = React.createElement;
  const languages = {en:'English',he:'עברית',es:'Español',ru:'Русский',ar:'العربية',fr:'Français'};
  const ids = Object.keys(languages);
  const key = 'pkUiLanguage';
  const labels = ['Language','שפה','Idioma','Язык','اللغة','Langue'];
  const valid = id => typeof id === 'string' && ids.includes(id);
  const rtl = id => id === 'he' || id === 'ar';
  const listeners = new Set();
  const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
  const url = new URL(location.href);
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  let current;
  function change(id,save = true) {
    if (!valid(id) || id === current) return;
    current = id;
    if (save) try { localStorage.setItem(key,id); } catch {}
    document.documentElement.lang = id;
    document.documentElement.dir = rtl(id) ? 'rtl' : 'ltr';
    listeners.forEach(fn => fn());
  }
  const requested = url.searchParams.get('uiLang');
  change(valid(requested) ? requested : valid(saved) ? saved : 'en', valid(requested));
  if (valid(requested)) {
    url.searchParams.delete('uiLang');
    try { history.replaceState(history.state,'',url.href); } catch {}
  }
  window.addEventListener('storage', event => {
    if (event.key === key) change(event.newValue || 'en',false);
  });
  const get = () => current;
  const useLanguage = () => React.useSyncExternalStore(subscribe,get);
  function text(key,...args) {
    if (typeof key !== 'string') return key;
    const lang = ids.indexOf(current);
    const value = lang > 0 && window.PSStrings?.[key]?.[lang-1] || key;
    if (!args.length) return value;
    return value.replace(/\{(\d+)\}/g, (m,n) => {
      const s = String(args[+n] ?? '');
      return rtl(current) ? '\u2068'+s+'\u2069' : s;
    });
  }
  function game(type) {
    if (typeof type !== 'string' || current === 'en') return type;
    const omaha = /^Omaha ?([4-7])$/i.exec(type);
    return omaha ? text('Omaha {0}',omaha[1]) : /^(Hold’em|Texas Hold’em|Poker|Tournament)$/.test(type) ? text(type) : type;
  }
  function Picker({place}) {
    const id = useLanguage(), label = labels[ids.indexOf(id)];
    return h('label',{className:'ps-language ps-language-'+place,dir:'ltr',title:label},
      h('svg',{viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor',strokeWidth:1.65,'aria-hidden':true},
        h('circle',{cx:12,cy:12,r:9.4}),
        h('ellipse',{cx:12,cy:12,rx:4.3,ry:9.4}),
        h('path',{d:'M2.6 12h18.8M4.5 6.5Q12 9 19.5 6.5M4.5 17.5Q12 15 19.5 17.5'})),
      h('span',{'aria-hidden':true},place==='login'?languages[id]:id.toUpperCase()),
      h('select',{value:id,onChange:e=>change(e.target.value),'aria-label':label},
        ids.map(code => h('option',{key:code,value:code,lang:code,dir:rtl(code)?'rtl':'ltr'},languages[code]))));
  }
  const number = value => rtl(current) ? '\u2066'+value+'\u2069' : value;
  return Object.freeze({text,game,useLanguage,Picker,number});
})();
