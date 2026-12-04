/* node tests/run.js : runs every tests/*.test.js, no dependencies */
var fs=require('fs'),path=require('path'),fail=0;
global.t=function(name,fn){try{fn();console.log('ok   '+name)}catch(e){fail++;console.log('FAIL '+name+'\n     '+(e&&e.message))}};
global.eq=function(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'not equal')+': got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
fs.readdirSync(__dirname).filter(function(f){return /\.test\.js$/.test(f)}).sort().forEach(function(f){console.log('# '+f);require(path.join(__dirname,f))});
console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0);
