// GLSL 450 to WGSL, and nothing else. Three plain functions, so the page needs no glue: room(n) gives a place for n bytes,
// translate(at, n, fragment) reads the text there and answers where its own text lies, said() tells how long that is (negative: it is the reason why not).
use naga::{back::wgsl, front::glsl, valid, ShaderStage};
static mut SAID: isize = 0;
fn work(text: &str, stage: ShaderStage) -> Result<String, String> {
    let module = glsl::Frontend::default().parse(&glsl::Options::from(stage), text).map_err(|e| e.emit_to_string(text))?;
    let info = valid::Validator::new(valid::ValidationFlags::all(), valid::Capabilities::default()).validate(&module).map_err(|e| e.emit_to_string(text))?;
    wgsl::write_string(&module, &info, wgsl::WriterFlags::empty()).map_err(|e| e.to_string())
}
fn hand(bytes: Vec<u8>) -> *mut u8 { Box::leak(bytes.into_boxed_slice()).as_mut_ptr() }
#[no_mangle] pub extern "C" fn room(n: usize) -> *mut u8 { hand(vec![0; n]) }
#[no_mangle] pub unsafe extern "C" fn free(at: *mut u8, n: usize) { drop(Box::from_raw(core::ptr::slice_from_raw_parts_mut(at, n))) }
#[no_mangle] pub unsafe extern "C" fn translate(at: *mut u8, n: usize, fragment: u32) -> *mut u8 {
    let text = Box::from_raw(core::ptr::slice_from_raw_parts_mut(at, n));
    let r = work(core::str::from_utf8(&text).unwrap_or(""), if fragment == 1 { ShaderStage::Fragment } else { ShaderStage::Vertex });
    let (sign, bytes) = match r { Ok(s) => (1, s.into_bytes()), Err(s) => (-1, s.into_bytes()) };
    SAID = sign * bytes.len() as isize; hand(bytes)
}
#[no_mangle] pub unsafe extern "C" fn said() -> isize { SAID }
