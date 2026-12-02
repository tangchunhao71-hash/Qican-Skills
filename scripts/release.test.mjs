import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkPublicFiles} from './privacy.mjs';
import {artifacts,resolveSelection,sha256,singleFile,skillFiles} from './release.mjs';

const sample = (name,body)=>new Map([[name,Buffer.from(body)]]);
test('隐私检查拦截虚构凭证、私人服务、个人路径、二进制和越界引用',()=>{
  const pretendSecret = ['gh','p','_', 'X'.repeat(35)].join('');
  const pretendDrive = ['https:', '', ['drive','google','com'].join('.'), 'a'].join('/');
  const pretendLocal = ['Z:', 'Users','Someone','Documents'].join('/');
  assert.throws(()=>checkPublicFiles(sample('input.md',pretendSecret)),/凭证/);
  assert.throws(()=>checkPublicFiles(sample('input.md',pretendDrive)),/地址/);
  assert.throws(()=>checkPublicFiles(sample('input.md',pretendLocal)),/路径/);
  assert.throws(()=>checkPublicFiles(sample('input.md','[outside](../outside.md)')),/越界/);
  assert.throws(()=>checkPublicFiles(sample('.env','placeholder')),/路径/);
  assert.throws(()=>checkPublicFiles(sample('skills/writer/SKILL.md','`../another-skill/references/mirror.md`')),/越界/);
  assert.throws(()=>checkPublicFiles(new Map([['sample.md',Buffer.from([0xff])]])),/UTF-8/);
});

test('发行 ZIP、摘要和单文件可重复生成',()=>{
  const a=artifacts(), b=artifacts();
  assert.deepEqual(a,b);
  const stand=a.get('cyber-qican.md').toString('utf8');
  assert.doesNotMatch(stand,/## G\. 文章专用/);
  assert.match(stand,/判断依据与例子/);
  assert.match(stand,/按需研究祈蚕的公开观点/);
  assert.match(stand,/## 深聊里的原创短推/);
  assert([...skillFiles(['cyber-qican']).keys()].includes('skills/cyber-qican/references/short-posts.md'));
  assert.doesNotMatch(stand,/references\//);
  assert.match(a.get('SHA256SUMS').toString('utf8'),new RegExp(sha256(a.get('cyber-qican.md'))));
  assert(skillFiles().size > 8);
});

test('整个 Skill 源使用 Windows CRLF 时，单文件输出和 LF 相同',()=>{
  const files=skillFiles();
  const crlf=new Map([...files].map(([name,source])=>[name,Buffer.from(source.toString('utf8').replaceAll('\n','\r\n'))]));
  assert.deepEqual(singleFile(files),singleFile(crlf));
});

test('计算传递依赖，拒绝循环和未知依赖',()=>{
  const graph=new Map([['a',[]],['b',['a']],['c',['b']]]);
  assert.deepEqual(resolveSelection(['c','b'],graph),['a','b','c']);
  assert.throws(()=>resolveSelection(['missing'],graph),/未知 Skill/);
  assert.throws(()=>resolveSelection(['loop'],new Map([['loop',['loop']]])),/循环依赖/);
  assert.deepEqual(resolveSelection(['article-workflow']),['cyber-qican','article-workflow']);
  assert([...skillFiles(['cyber-qican']).keys()].every(path=>path.startsWith('skills/cyber-qican/')));
});
