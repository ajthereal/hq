var fs=require('fs'),path=require('path');
var src=fs.readFileSync(path.join(__dirname,'..','js','people.js'),'utf8');
var m=/function normPhone\(s\)\{[^\n]*\}/.exec(src);if(!m)throw new Error('normPhone not found in js/people.js');
var normPhone=new Function(m[0]+';return normPhone')();
[['0812-3456-789','628123456789'],['+62 812 3456 789','628123456789'],['62812345678','62812345678'],['620812345678','62812345678'],['8123456789','628123456789'],
 ['9123 4567','6591234567'],['+65 8123 4567','6581234567'],['','']].forEach(function(c){
 t('normPhone '+JSON.stringify(c[0]),function(){eq(normPhone(c[0]),c[1])})});
