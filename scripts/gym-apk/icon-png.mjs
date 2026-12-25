// The gym's launcher icon drawn as finished pictures (build.mjs), not as a logo sized in XML.
// Android's own launchers honour a size set on a layer inside the icon XML, but other screens do not
// (some package installers, some launchers and widgets): they stretch the logo to the whole icon and
// the mask cuts it. So the logo is shrunk here and placed, with its margin, on a transparent square
// the size of the icon; whatever draws that square shows the logo exactly as meant.
// No image library: a small PNG reader and writer on node:zlib, and an area-average resize.

import zlib from 'node:zlib'

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }

/** RGBA pixels of an 8-bit PNG ({ width, height, data }), or null for anything it does not read. */
export function decodePng(buf) {
  try {
    if (!Buffer.isBuffer(buf) || !buf.subarray(0, 8).equals(SIGNATURE)) return null
    let i = 8, ihdr = null, plte = null, trns = null
    const idat = []
    while (i + 8 <= buf.length) {
      const len = buf.readUInt32BE(i), type = buf.toString('latin1', i + 4, i + 8), data = buf.subarray(i + 8, i + 8 + len)
      if (type === 'IHDR') ihdr = { width: data.readUInt32BE(0), height: data.readUInt32BE(4), depth: data[8], color: data[9], interlace: data[12] }
      else if (type === 'PLTE') plte = data
      else if (type === 'tRNS') trns = data
      else if (type === 'IDAT') idat.push(data)
      else if (type === 'IEND') break
      i += 12 + len
    }
    if (!ihdr || ihdr.depth !== 8 || ihdr.interlace !== 0 || !(ihdr.color in CHANNELS)) return null
    const { width, height, color } = ihdr
    const bpp = CHANNELS[color], stride = width * bpp
    const raw = zlib.inflateSync(Buffer.concat(idat))
    if (raw.length < height * (stride + 1)) return null
    const px = Buffer.alloc(height * stride)
    for (let y = 0; y < height; y++) {
      const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, row = y * stride, prev = row - stride
      for (let x = 0; x < stride; x++) {
        const a = x >= bpp ? px[row + x - bpp] : 0, b = y ? px[prev + x] : 0, c = x >= bpp && y ? px[prev + x - bpp] : 0
        let v = raw[src + x]
        if (f === 1) v += a
        else if (f === 2) v += b
        else if (f === 3) v += (a + b) >> 1
        else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c }
        px[row + x] = v & 255
      }
    }
    const data = Buffer.alloc(width * height * 4)
    for (let k = 0; k < width * height; k++) {
      const s = k * bpp, d = k * 4
      if (color === 6) { px.copy(data, d, s, s + 4); continue }
      if (color === 2) {
        data[d] = px[s]; data[d + 1] = px[s + 1]; data[d + 2] = px[s + 2]
        data[d + 3] = trns && trns.length >= 6 && trns.readUInt16BE(0) === px[s] && trns.readUInt16BE(2) === px[s + 1] && trns.readUInt16BE(4) === px[s + 2] ? 0 : 255
      } else if (color === 0 || color === 4) {
        data[d] = data[d + 1] = data[d + 2] = px[s]
        data[d + 3] = color === 4 ? px[s + 1] : (trns && trns.length >= 2 && trns.readUInt16BE(0) === px[s] ? 0 : 255)
      } else {
        const j = px[s]
        if (!plte || 3 * j + 2 >= plte.length) return null
        data[d] = plte[3 * j]; data[d + 1] = plte[3 * j + 1]; data[d + 2] = plte[3 * j + 2]
        data[d + 3] = trns && j < trns.length ? trns[j] : 255
      }
    }
    return { width, height, data }
  } catch { return null }
}

/** Area-average resize of RGBA pixels to w×h, in premultiplied alpha so edges do not darken. */
export function resize({ width, height, data }, w, h) {
  const out = Buffer.alloc(w * h * 4)
  const sx = width / w, sy = height / h
  for (let y = 0; y < h; y++) {
    const y0 = y * sy, y1 = y0 + sy
    for (let x = 0; x < w; x++) {
      const x0 = x * sx, x1 = x0 + sx
      let r = 0, g = 0, b = 0, a = 0, area = 0
      for (let yy = Math.floor(y0); yy < Math.min(height, Math.ceil(y1)); yy++) {
        const wy = Math.min(yy + 1, y1) - Math.max(yy, y0)
        for (let xx = Math.floor(x0); xx < Math.min(width, Math.ceil(x1)); xx++) {
          const wgt = wy * (Math.min(xx + 1, x1) - Math.max(xx, x0))
          const i = (yy * width + xx) * 4, al = data[i + 3] * wgt
          r += data[i] * al; g += data[i + 1] * al; b += data[i + 2] * al; a += al; area += wgt
        }
      }
      const o = (y * w + x) * 4
      if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a) }
      out[o + 3] = area > 0 ? Math.round(a / area) : 0
    }
  }
  return { width: w, height: h, data: out }
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

/** An RGBA PNG of the pixels. */
export function encodePng({ width, height, data }) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6
  const raw = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++) data.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

/**
 * A square transparent PNG of `side` px standing for `canvasDp` dp, with the logo (decoded RGBA)
 * centred at { w, h } dp. Returns the PNG buffer.
 */
export function placeLogo(logo, { side, canvasDp, w, h }) {
  const pw = Math.max(1, Math.round(w * side / canvasDp)), ph = Math.max(1, Math.round(h * side / canvasDp))
  const small = resize(logo, pw, ph)
  const data = Buffer.alloc(side * side * 4)
  const ox = Math.floor((side - pw) / 2), oy = Math.floor((side - ph) / 2)
  for (let y = 0; y < ph; y++) small.data.copy(data, ((oy + y) * side + ox) * 4, y * pw * 4, (y + 1) * pw * 4)
  return encodePng({ width: side, height: side, data })
}
