from pathlib import Path
import re,json
icons={}
for name in 'presentation upload download settings-2 chart-column notebook-pen chevron-left chevron-right play panels-top-left map share-2 grip-vertical file-text type image video table undo-2 redo-2 plus copy trash-2 folder-open save file-plus-2 cloud chevron-up chevron-down bold italic align-left align-center align-right bring-to-front send-to-back sheet palette pencil a-arrow-up a-arrow-down highlighter move sliders-horizontal layout-template shapes lightbulb scaling x mouse-pointer-click'.split():
 s=Path('tools/node_modules/lucide-static/icons/'+name+'.svg').read_text()
 icons[name]=s[s.index('<svg'):]
Path('web/icons.mjs').write_text('const icons='+json.dumps(icons)+';\n'+'''export function icon(key){
  const svg=new DOMParser().parseFromString(icons[key],'image/svg+xml').documentElement;
  svg.setAttribute('aria-hidden','true');
  return document.importNode(svg,true);
}
''')
