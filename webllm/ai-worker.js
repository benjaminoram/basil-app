// Basil's language-model worker: runs WebLLM (@mlc-ai/web-llm, Apache-2.0) off the page, so its WebAssembly and WebGPU work does not
// need the page's script policy loosened and does not block drawing. setup.sh copies this file next to WebLLM's lib/index.js, which
// app/webllm/ points at; deploy/publish.py copies both. The page (infra/ai-engine.js) talks to it with messages:
//   {id, kind: 'probe'}                                            -> {id, gpu: true|false}
//   {id, kind: 'generate', model, system, user, schema, maxTokens} -> {id, progress, text}* then {id, reply} or {id, error}
// The model's files are downloaded from Hugging Face on first use and kept in the browser's Cache Storage by WebLLM.
import {MLCEngine} from './index.js';

let engine = null,
  loaded = '',
  current = 0;
const progress = report => postMessage({id: current, progress: report.progress, text: report.text});

async function generate(data) {
  if (!engine) engine = new MLCEngine({initProgressCallback: progress});
  if (loaded !== data.model) {
    loaded = '';
    await engine.reload(data.model, {context_window_size: 8192});
    loaded = data.model;
  }
  const answer = await engine.chat.completions.create({
    messages: [
      {role: 'system', content: data.system},
      {role: 'user', content: data.user}
    ],
    temperature: 0,
    max_tokens: data.maxTokens || 1024,
    response_format: data.schema ? {type: 'json_object', schema: JSON.stringify(data.schema)} : {type: 'json_object'}
  });
  return answer.choices[0].message.content;
}

self.onmessage = async ({data}) => {
  current = data.id;
  try {
    if (data.kind === 'probe') {
      const adapter = navigator.gpu ? await navigator.gpu.requestAdapter() : null;
      postMessage({id: data.id, gpu: !!adapter});
    } else if (data.kind === 'generate') postMessage({id: data.id, reply: await generate(data)});
    else postMessage({id: data.id, error: 'unknown request ' + data.kind});
  } catch (error) {
    postMessage({id: data.id, error: String((error && error.message) || error)});
  }
};
