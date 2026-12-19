import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import postcss from 'postcss';

test('RUN gesture instructions keep contrast over light road paint',()=>{
  const sheet=postcss.parse(readFileSync(new URL('../app/runner.css',import.meta.url),'utf8'));
  const props={};sheet.walkRules('.runner-howto',rule=>{if(rule.parent.type==='root')rule.walkDecls(d=>props[d.prop]=d.value);});
  function luminance(hex) {
    assert.match(hex,/^#[0-9a-f]{6}$/i,'the panel must cover moving scenery with an opaque color');
    const rgb=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  }
  const [hi,lo]=[luminance(props.color),luminance(props.background)].sort((a,b)=>b-a);
  assert.ok((hi+.05)/(lo+.05)>=4.5,'14–16 px instructions meet normal-text contrast');
});
