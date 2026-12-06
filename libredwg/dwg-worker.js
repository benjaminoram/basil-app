// DWG -> DXF conversion runs here, in a Web Worker served from the app's own origin. The WebAssembly reader needs eval-style code
// generation (embind), which the page's security policy does not allow; a worker file is governed by its own headers instead, so the
// permission stays out of the page. It also keeps a damaged or hostile DWG from freezing the drawing window.
let lib = null;
self.onmessage = async e => {
  const {id, base, buf} = e.data;
  try {
    if (!lib) {
      const mod = await import(base + '/dist/libredwg-web.js');
      lib = await mod.LibreDwg.create(base + '/wasm');
    }
    const out = lib.dwg_write_dxf(buf);
    self.postMessage({id, out: out || null});
  } catch (err) {
    self.postMessage({id, error: String((err && err.message) || err)});
  }
};
