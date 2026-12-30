/* js/auto-watch.js (warnings in To do) and the pure part of backup.gs. Made-up data only. */
var fs=require('fs'),path=require('path'),vm=require('vm');
var box={window:{},DYTODO:[],CH:{rows:[]}};vm.createContext(box);
function load(f){vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),box)}
load('js/auto-watch.js');load('backup.gs');
box.au_dn_=function(s){return Date.parse(s+'T00:00:00Z')/864e5};
function row(time,title){return {time:time,title:title||'Inbox'}}
var AT=Date.parse('2026-12-30T10:00:00+07:00');
function ids(rows,at){return JSON.parse(JSON.stringify(box.awRows(rows,at===undefined?AT:at))).map(function(r){return r.id+':'+r.text})}
t('warnings: none before a real read, or with no rows',function(){eq(ids([row('2026-12-01 03:00','Brain backup')],0),[]);eq(ids([]),[])});
t('warnings: Brain backup 9 days old, not 8, and only the exact title',function(){
 var now=row('2026-12-30 06:00');
 eq(ids([row('2026-12-21 03:00','Brain backup'),now]),['aw-backup:Brain backup is 9 days old']);
 eq(ids([row('2026-12-22 03:00','Brain backup'),now]),[]);
 eq(ids([row('2026-12-01 03:00','Brain backup failed'),now]),[])});
t('warnings: quiet for more than 26 hours',function(){
 eq(ids([row('2026-12-29 08:00')]),[]);
 eq(ids([row('2026-12-29 07:59')]),['aw-quiet:HQ\u2019s automations have been quiet since Tue 29 Dec'])});
t('backup check: due when any repo is missing or 7 days old; Brain is not brain-private',function(){
 var day=box.au_dn_('2026-12-30'),all=['Brain-2026-12-27.zip','brain-private-2026-12-27.zip','ST-Kit-2026-12-24.zip'];
 eq(box.bkDue_(all,day),false);
 eq(box.bkDue_(all.slice(1),day),true,'brain-private does not stand in for Brain');
 eq(box.bkDue_(all.slice(0,2).concat('ST-Kit-2026-12-23.zip'),day),true);
 eq(box.bkDue_(all.concat('Brain-2026-12-06.zip'),day),false,'the newest counts');
 eq(box.bkDue_([],day),true)});
