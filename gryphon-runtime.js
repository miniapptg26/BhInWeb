(()=>{
const prefix='gryphon-app-local:v1:5bc8ec82-b3d5-41f2-9b78-fb85e7d2b02a:';
window.gryphon={storage:{
get:async key=>JSON.parse(localStorage.getItem(prefix+key)||'null'),
set:async(key,value)=>{localStorage.setItem(prefix+key,JSON.stringify(value));return value},
remove:async key=>{localStorage.removeItem(prefix+key)}}};
})();