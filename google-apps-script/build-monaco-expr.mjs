import fs from "fs";

const b = fs.readFileSync(new URL("./Code.gs", import.meta.url)).toString("base64");
const expr = `(function(){
  const b64=${JSON.stringify(b)};
  const bytes=Uint8Array.from(atob(b64),function(c){return c.charCodeAt(0);});
  const code=new TextDecoder('utf-8').decode(bytes);
  const m=monaco.editor.getModels()[0];
  m.setValue(code);
  return {len:code.length,preview:code.slice(0,80)};
})()`;
fs.writeFileSync(new URL("./set-monaco-expr.js", import.meta.url), expr);
console.log("ok", expr.length);