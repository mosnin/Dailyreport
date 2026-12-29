'use client'
import { hasOpenModal } from "@/hooks/useWorkspaceDialog";
import { Pressable } from "@/components/ui/button";
import NodeAvatar from './NodeAvatar'
import { aggregate, bend, identity, location3, wave, flight } from '../lib/lab/spatial'
import { band, cameraFor } from '../lib/explore/navigation'

import { cue } from '../lib/lab/cue'
import { gpuRenderer } from '../lib/lab/gpu'
import { Play, Square } from '@/components/icons'
import { useRef, useEffect, useEffectEvent, useImperativeHandle, useState } from 'react'
import { forceSimulation, forceLink, forceCollide, forceX, forceY, forceZ } from 'd3-force-3d'
import {
  pinchFactor,
  nextStop,
  zoomAt,
  normalizeWheel,
  velocity,
  decay,
  rubber,
} from '../lib/craft/canvas-navigation'
import { motionOff, observeMotion } from '@/lib/motion-preference'
const compact = (n) => n.toLocaleString('en-US')
import { Scan, Minus, Plus, Orbit, Hand, Box, CircleHelp, RotateCcw } from '@/components/icons'
const anchors = [
  [0.37, 0.41, 38],
  [0.22, 0.22, -54],
  [0.52, 0.184, 12],
  [0.74, 0.26, -32],
  [0.143, 0.51, 25],
  [0.61, 0.49, -16],
  [0.822, 0.57, 35],
  [0.475, 0.76, 16],
  [0.24, 0.77, -16],
  [0.71, 0.8, -34],
]
const clamp = (v, l, h) => Math.max(l, Math.min(h, v)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export function place(net, w, h, opt) {
  let seed = 2411
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const { nodes, hubs, links, level } = net,
    n = hubs.length,
    portrait = w / h < 0.93
  const scale = clamp(Math.min(w / 1060, h / 700), 0.5, 1.6),
    dense = n >= 8,
    detail = level >= 3
  const unit = scale * (dense ? 1 : n === 1 ? 1.45 : 1.16)
  function pos(a, x, y, z) {
    Object.assign(a, {
      x,
      y,
      z,
      ax: x,
      ay: y,
      az: z,
      vx: 0,
      vy: 0,
      vz: 0,
      rad: (a.r * clamp(Math.sqrt(unit), 0.69, 1.25) * opt.scale) / 100,
    })
  }
  hubs.forEach((a, i) => {
    let x = 0,
      y = 0,
      z = 0
    if (n > 1 && !net.lab) {
      let anchor = anchors[net.groups.indexOf(a.name)]
      if (dense && anchor && !portrait && hubs.every((h) => net.groups.includes(h.name))) {
        x = (anchor[0] - 0.5) * w * 0.973
        y = (anchor[1] - 0.5) * h * 0.965
        z = anchor[2] * scale
      } else if (dense && (!portrait || n > 10)) {
        const columns = Math.max(2, Math.round(Math.sqrt((n * w) / h))),
          rows = Math.ceil(n / columns)
        x = (((i % columns) + 0.5) / columns - 0.5) * w * 0.94
        y = ((Math.floor(i / columns) + 0.5) / rows - 0.5) * h * 0.94
        z = (rnd() - 0.5) * 110
      } else if (dense && portrait) {
        x = ((i % 2 ? 0.705 : 0.28) - 0.5) * w
        y = (Math.floor(i / 2) / (Math.ceil(n / 2) - 1) - 0.5) * h * 0.79
        z = (rnd() - 0.5) * w * 0.22
      } else {
        const angle =
          (2 * Math.PI * i) / n + (n === 2 ? (portrait ? 1.57 : 0) : -0.5 * Math.PI + 0.25)
        x = w * 0.298 * Math.cos(angle)
        y = h * 0.3 * Math.sin(angle)
        z = (rnd() - 0.5) * 140 * scale
      }
    }
    if (net.lab) {
      const t = (i + 0.5) / n,
        turn = t * 2 * Math.PI,
        mag = Math.sqrt(t),
        shell = i * 2.39996
      if (opt.layout === 'Radial') {
        x = Math.cos(turn) * w * 0.4
        y = Math.sin(turn) * h * 0.37
        z = Math.sin(turn * 3) * 45
      }
      if (opt.layout === 'Force' || opt.layout === 'Terrain') {
        x = Math.cos(shell) * w * 0.4 * mag
        z = Math.sin(shell) * mag * Math.min(214, w * 0.32)
        y =
          opt.layout === 'Terrain'
            ? h * (0.24 - Math.min(0.62, a.score * n * 0.2 + Math.sqrt(a.energy) * 0.5))
            : Math.sin(shell) * h * 0.4 * mag
      }
      if (opt.layout === 'Timeline') {
        x = w * (t - 0.5) * 0.86
        y = h * ((i % 6) / 6 - 0.42) * 0.65
        z = Math.floor(t * 5) * 35 - 70
      }
      const pull = opt.gravity ? Math.min(1, Math.sqrt(a.energy) * 2) : 0
      x *= 1 - pull
      y *= 1 - pull
      z *= 1 - pull
    }
    if (a.spoke && opt.layout === 'Force') {
      const turn = a.spoke[0] * 2 * Math.PI - 0.5 * Math.PI
      const reach = a.spoke[1] * (opt.gravity ? 1 - Math.min(0.8, Math.sqrt(a.energy) * 2) : 1)
      x = Math.cos(turn) * w * reach
      y = Math.sin(turn) * h * reach
      z = Math.sin(turn * 3) * reach * Math.min(w, h) * 0.48
    }
    if (net.lab && a.tree) {
      if (opt.layout === 'Matrix') {
        const cols = Math.min(n, Math.max(1, Math.round(Math.sqrt((n * w) / h))))
        const rows = Math.ceil(n / cols)
        x = (((i % cols) + 0.5) / cols - 0.5) * w * 0.94
        y = ((Math.floor(i / cols) + 0.5) / rows - 0.5) * h * 0.94
        z = (rnd() - 0.5) * 95
      }
      ;[x, y, z] = location3({ ...a, x, y, z }, w, h, opt)
      a.fy = opt.layout === 'Timeline' ? y : null
    }
    if (a.anchor) {
      const [across, along, depth] = a.anchor
      x = (portrait ? along : across) * w
      y = (portrait ? across : along) * h
      z = depth * scale
    }
    pos(a, x, y, z)
    const count = a.children.length,
      phi = rnd() * 6.28
    const spread = n === 1 ? 0.36 : !dense ? Math.min(0.215, 0.43 / Math.sqrt(n)) : 0
    a.children.forEach((b, j) => {
      const t = j * 2.4 + phi + rnd() * 0.5
      const length = 0.28 + 0.73 * Math.sqrt((j + 0.3) / count)
      let u = unit * (48 + Math.sqrt(count) * 13) * length * (0.81 + rnd() * 0.35)
      let wx = dense ? u * 1.03 : spread * w * length,
        wy = dense ? u * 0.89 : spread * h * length
      if (n === 1 && count < 8) {
        wx = w * 0.27
        wy = h * 0.285
      }
      if (portrait && dense) {
        wx = Math.min(wx, w * 0.17)
        wy = Math.min(wy, h * 0.078)
      }
      pos(b, x + Math.cos(t) * wx, y + Math.sin(t) * wy, z + (rnd() - 0.5) * unit * 111)
      const start = rnd() * 6.28
      b.children.forEach((c, k) => {
        const beta = start + (Math.PI * 2 * (k + rnd() * 0.45)) / b.children.length
        const len = (detail ? 58 : 39) * unit * (0.38 + rnd() * 0.81)
        pos(
          c,
          b.x + Math.cos(beta) * len,
          b.y + Math.sin(beta) * len,
          b.z + (rnd() - 0.5) * unit * 42,
        )
      })
    })
  })
  for (const a of nodes)
    if (a.pin) {
      const [x, y, z] = a.pin.xyz
      pos(a, x - 492, y - 260, clamp(z, -180, 180))
    }
  for (const l of links)
    l.length = Math.hypot(
      l.source.x - l.target.x,
      l.source.y - l.target.y,
      l.source.z - l.target.z,
    )
  // Keep the projected cloud inside the initial field of view, including satellite nodes.
  const lens = Math.max(700, w, h) * 1.8
  for (const [axis, size, pad] of [
    ['x', w, 17],
    ['y', h, 21],
  ]) {
    const far = Math.max(
      0,
      ...nodes.map((n) => (Math.abs(n[axis]) * lens) / (lens - n.z) + n.rad),
    )
    const ratio = clamp((size * 0.5 - pad) / Math.max(1, far), 0.1, 1)
    nodes.forEach((n) => (n['a' + axis] = n[axis] *= ratio))
  }
  for (const a of nodes)
    if (a.pin?.locked) {
      a.fx = a.x
      a.fy = a.y
      a.fz = a.z
    }
  const sim = forceSimulation(nodes, 3)
    .stop()
    .velocityDecay(0.39)
    .alphaDecay(0.065)
    .force(
      'links',
      forceLink(links)
        .distance((l) =>
          net.lab && opt.layout === 'Force' ? Math.min(125, l.length) : l.length,
        )
        .strength((l) =>
          net.lab ? (opt.layout === 'Force' ? 0.095 : 0.012) : l.weak ? 0.021 : 0.4,
        ),
    )
    .force('avoid', forceCollide((d) => d.rad + 3.8 * scale).iterations(2))
    .force('x', forceX((d) => d.ax).strength(0.093))
    .force('y', forceY((d) => d.ay).strength(0.093))
    .force('z', forceZ((d) => d.az).strength(0.115))
  sim.tick(6)
  return sim
}
function mount(el, net, opt, pick, zoom, tip, panMode, previous, onSlice, initialCamera) {
  const before = new Map(previous.current),
    began = performance.now()
  const { nodes, links, hubs } = net,
    g = el.getContext('2d')
  let reduced = motionOff()
  el.dataset.finish = 'Flat'
  let hardware = null,
    center,
    well,
    slice = opt.slice,
    tour,
    tone
  if (net.lab && opt.gpu)
    try {
      hardware = gpuRenderer()
    } catch (error) {
      console.warn('Using canvas', error)
    }
  el.dataset.renderer = hardware ? 'WebGL' : 'Canvas'
  const prior = previous.view
  let restore = !previous.restored && initialCamera,
    lensState,
    needsFrame = false
  const additions = net.lab && before.size ? nodes.filter((n) => !before.has(identity(n))) : []
  let focus =
    net.focus || prior?.id
      ? nodes.find((n) => (net.focus ? n.action === net.focus : prior.id === identity(n)))
      : null
  previous.current.clear()
  let w,
    h,
    sim,
    dead = false,
    raf,
    move,
    settle,
    cam = prior?.cam || { x: 0, y: 0, z: 1 },
    yaw = prior?.yaw || 0,
    pitch = prior?.pitch || 0,
    hover,
    drag,
    pinch,
    labels = [],
    proj = [],
    space = false
  const pointers = new Map(),
    events = []
  const on = (target, name, f, options) => {
    target.addEventListener(name, f, options)
    events.push(() => target.removeEventListener(name, f, options))
  }
  const around = new Map(nodes.map((n) => [n, new Set([n])]))
  for (const { source, target } of links) {
    around.get(source).add(target)
    around.get(target).add(source)
  }
  const priority = [...nodes].sort((a, b) => b.r - a.r)
  const leads = hubs
    .map((n) => n.children.slice().sort((a, b) => b.r - a.r)[0])
    .filter(Boolean)
  const font = ' "Inter Variable", Inter, sans-serif'
  function draw() {
    if (dead || !w) return
    g.clearRect(0, 0, w, h)
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch),
      lens = Math.max(700, w, h) * 1.8
    const phase = (performance.now() - began) / 1200,
      blend = reduced || !net.lab ? 1 : Math.min(1, phase) ** 2 * (3 - 2 * Math.min(1, phase))
    let pulse = false
    for (const n of nodes) {
      const old = before?.get(identity(n))
      const nx = old ? old.x + (n.x - old.x) * blend : n.x,
        ny = old ? old.y + (n.y - old.y) * blend : n.y,
        nz = old ? old.z + (n.z - old.z) * blend : n.z
      const x = nx * cs + nz * sn,
        z = nz * cs - nx * sn
      n.depth = z * cp + ny * sp
      n.clipped = net.lab && slice < 100 && n.depth > slice * 2
      if (net.lab) {
        previous.current.set(identity(n), { x: nx, y: ny, z: nz })
      }
      const k = (cam.z * lens) / (lens - n.depth)
      n.u = w / 2 + cam.x + x * k
      n.v = h / 2 + cam.y + (ny * cp - z * sp) * k
      n.R = n.rad * Math.pow(k, 0.65)
      n.k = k
    }
    const packed = [],
      text = []
    const origin = additions[0],
      ox = origin?.u,
      oy = origin?.v
    if (net.lab)
      for (const n of nodes) {
        if (opt.waves && origin && !reduced) {
          const dx = n.u - ox,
            dy = n.v - oy,
            d = Math.hypot(dx, dy) || 1
          const k = wave(d, phase * 1200, additions.length) / d
          n.u += dx * k
          n.v += dy * k
        }
        if (well) {
          const k = Math.min(0.78, Math.sqrt(n.energy || 0) * 1.5)
          n.u += (well.x - n.u) * k
          n.v += (well.y - n.v) * k
        }
        n.revealed = center && Math.hypot(n.u - center.x, n.v - center.y) < 76
        if (n.revealed) n.clipped = false
      }
    const near = lensState?.nodes || around.get(hover || focus)
    if (lensState?.isolate) for (const n of nodes) if (!near.has(n)) n.clipped = true
    const zoomLevel =
      cam.z < 0.72
        ? 'Overview'
        : cam.z < 1.65
          ? 'Names'
          : cam.z < 2.75
            ? 'Connections'
            : 'Evidence'
    if (el.dataset.detail !== zoomLevel) el.dataset.detail = zoomLevel
    const metadata = []
    const ink = band(cam.z, 1.65, 2.75)
    const contextInk = band(cam.z, 0.18, 0.54)
    for (const l of links) {
      const { source: a, target: b, weak } = l
      if (a.clipped || b.clipped) continue
      const lit = net.lab && (a.energy || 0) + (b.energy || 0) > 0.045
      const focus = lensState ? lensState.edges.has(l) : a === hover || b === hover || lit
      if (lensState?.isolate && !focus) continue
      g.globalAlpha = focus
        ? 0.92
        : near
          ? 0.095
          : weak
            ? 0.24
            : b.type === 'Evidence'
              ? 0.48
              : 0.54
      if (lensState && !focus) g.globalAlpha = 0.047
      if (!focus && (b.r < 3 || a.r < 3)) g.globalAlpha *= 0.13 + 0.87 * band(cam.z, 0.4, 1)
      g.strokeStyle = focus ? '#fff' : weak && a.color !== b.color ? '#a5aec3' : b.color
      g.lineWidth = focus ? 1.1 : weak ? 0.56 : 0.67
      g.beginPath()
      g.moveTo(a.u, a.v)
      const [cx, cy] = bend(
        a,
        b,
        l.confidence,
        net.lab && opt.arcs,
        net.lab && opt.bundle,
        w,
        h,
      )
      if (hardware) packed.push(a.u, a.v, b.u, b.v, cx, cy, g.globalAlpha)
      else {
        if (net.lab && (opt.arcs || opt.bundle)) g.quadraticCurveTo(cx, cy, b.u, b.v)
        else g.lineTo(b.u, b.v)
        g.stroke()
      }
      if (net.lab && opt.flow && focus && !reduced && !document.hidden) {
        pulse = true
        const t = phase % 1,
          k = 1 - t
        g.beginPath()
        g.arc(
          a.u * k * k + 2 * cx * t * k + b.u * t * t,
          a.v * k * k + 2 * cy * t * k + b.v * t * t,
          2,
          0,
          Math.PI * 2,
        )
        g.fillStyle = '#fff'
        g.fill()
      }
    }
    if (pulse || blend < 1) schedule()
    proj = nodes.filter((n) => !n.clipped).sort((a, b) => a.depth - b.depth)
    const visible = !lensState && net.lab && opt.lod && cam.z < 0.75 ? aggregate(proj) : proj
    for (const a of visible) {
      a.opacity =
        near && !near.has(a)
          ? lensState?.nodes
            ? 0.105
            : 0.29
          : clamp((a.r < 3 ? 0.82 : 0.96) + a.depth / 680, 0.48, 1)
      if (!near?.has(a) && a.r < 3) a.opacity *= 0.16 + 0.84 * band(cam.z, 0.4, 1)
      if (hardware) continue
      g.globalAlpha = a.opacity
      g.fillStyle = a.color
      g.beginPath()
      g.arc(a.u, a.v, a.R, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
    g.shadowBlur = 0
    labels = []
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    const occupied = []
    const crowded = nodes.length > 96,
      small = w < 610
    const limit =
      opt.labels === 3 ? 90 : opt.labels === 2 ? (small ? 0 : Math.floor(w / 104)) : 0
    let used = 0
    const order = lensState
        ? [
            lensState.start,
            ...(lensState.end ? [lensState.end] : []),
            ...lensState.nodes,
            ...priority,
          ]
        : hover
          ? [hover, ...hubs, ...priority.filter((a) => near.has(a)), ...priority]
          : net.lab
            ? [...hubs.filter((n) => n.part === 'root'), ...hubs]
            : [...hubs, ...leads, ...priority],
      seen = new Set()
    for (const a of order) {
      if (a.clipped || seen.has(a)) continue
      seen.add(a)
      const major = net.lab
          ? a.energy > 0.04 ||
            a.part === 'root' ||
            a.r > 8.3 ||
            (a.proofCaption && !a.action?.claim)
          : hubs.includes(a),
        active = hover === a || focus === a || a.revealed,
        close = near?.has(a),
        high = major || active
      if (lensState && !close && !active) continue
      if (!active && !opt.labels) continue
      if (net.lab && a.action?.claim && !a.proofCaption && !active && !close && cam.z < 2.7)
        continue
      if (!high && !close && crowded && opt.labels === 2 && cam.z <= 1 && a.r < 4.5) continue
      if (
        !high &&
        !close &&
        (opt.labels === 1 ||
          (crowded && ((a.r < 3 && cam.z < 1.85) || used >= limit * cam.z * cam.z)))
      )
        continue
      if (!high && !close && a.r < 3 && cam.z < 1.3 && nodes.length > 110) continue
      const max = small ? 24 : 39
      const caption = a.proofCaption || a.name
      const title = caption.length > max ? caption.slice(0, max - 1) + '…' : caption
      const size = high ? (small ? 11.7 : 14.4) : a.type === 'System' ? 11.6 : 11.1
      g.font = (high ? '550 ' : '400 ') + size + 'px' + font
      const width = g.measureText(title).width
      const x = clamp(a.u, width / 2 + 4, w - width / 2 - 4)
      if (a.u < 0 || a.u > w) continue
      const offset = a.R + (high ? 13 : 10)
      const positions = [a.v + offset]
      if (!crowded && (net.lab || net.level >= 3)) positions.push(a.v - offset)
      const y = positions.find((y) => {
        if (y < 8 || y > h - 7) return false
        if (active) return true
        if (
          occupied.some(
            (q) => Math.abs(x - q.x) < (width + q.width) / 2 + 10 && Math.abs(y - q.y) < 19,
          )
        )
          return false
        return (
          high ||
          close ||
          !nodes.some(
            (b) =>
              b !== a &&
              !b.clipped &&
              (b.r > 6 || !crowded) &&
              Math.abs(y - b.v) < b.R + 6 &&
              Math.abs(x - b.u) < width / 2 + 4,
          )
        )
      })
      if (y === undefined) continue
      occupied.push({ x, y, width })
      labels.push({ x, y, width, a })
      if (!high) used++
      g.globalAlpha = near && !close ? 0.4 : 1
      if (!active && !close) g.globalAlpha *= high ? contextInk : band(cam.z, 0.55, 0.92)
      if (ink && (!near || close) && a.detail) metadata.push({ a, x, y, above: y < a.v })
      g.lineWidth = high ? 4.5 : 3.4
      g.strokeStyle = 'rgba(0,0,0,.94)'
      if (hardware) {
        text.push({ title, x, y, size, opacity: g.globalAlpha })
        continue
      }
      g.strokeText(title, x, y)
      g.fillStyle = high || close ? '#fbfbfc' : '#c3c3c7'
      g.fillText(title, x, y)
    }
    g.globalAlpha = 1
    if (hardware)
      g.drawImage(
        hardware.draw(w, h, visible, packed, text, Math.min(devicePixelRatio, 2)),
        0,
        0,
        w,
        h,
      )
    // Reserve space for primary names first. Secondary text follows the
    // same projection and appears only where it fits at the current scale.
    g.font = '400 11px "Inter Variable",Inter,sans-serif'
    let shown = 0
    for (const { a, x: cx, y: cy, above } of metadata) {
      const text = a.detail.replace(/^https?:\/\//, '').replace(/\s+/g, ' ')
      const length = small ? 31 : 48
      const title = text.length > length ? text.slice(0, length - 1) + '…' : text
      const width = g.measureText(title).width,
        y = cy + (above ? -16 : 16),
        x = clamp(cx, width / 2 + 5, w - width / 2 - 5)
      if (
        y < 9 ||
        y > h - 8 ||
        occupied.some(
          (b) => Math.abs(b.x - x) < (width + b.width) / 2 + 5 && Math.abs(b.y - y) < 14,
        ) ||
        proj.some((b) => Math.abs(y - b.v) < b.R + 5 && Math.abs(x - b.u) < width / 2 + b.R)
      )
        continue
      occupied.push({ x, y, width })
      labels.push({ x, y, width, a })
      g.globalAlpha = ink
      g.lineWidth = 3
      g.strokeStyle = '#000'
      g.fillStyle = '#aeafb4'
      g.strokeText(title, x, y)
      g.fillText(title, x, y)
      shown++
    }
    if (el.dataset.annotations !== String(shown)) el.dataset.annotations = String(shown)
    g.globalAlpha = 1
    if (net.lab) {
      g.lineWidth = 1
      g.strokeStyle = '#ffffff55'
      g.fillStyle = '#eee'
      g.font = '12px Inter,sans-serif'
      if (slice < 100) {
        const y = (h * (slice + 100)) / 200
        g.beginPath()
        g.moveTo(0, y)
        g.lineTo(w, y)
        g.stroke()
        g.fillText('z ' + slice * 2, 36, y - 10)
      }
      if (center) {
        g.beginPath()
        g.arc(center.x, center.y, 76, 0, 2 * Math.PI)
        g.stroke()
      }
      const n = hover || focus
      if (opt.anchors && n && !n.clipped) {
        const caption = (n.date || n.type) + ' · ' + n.caption
        const half = Math.min(w / 2, g.measureText(caption).width / 2 + 8)
        const x = clamp(n.u + 85, half, w - half),
          y = clamp(n.v - 62, 24, h - 40)
        g.beginPath()
        g.moveTo(n.u, n.v)
        g.lineTo(x, y + 14)
        g.stroke()
        g.lineWidth = 3
        g.strokeStyle = '#000'
        g.strokeText(caption, x, y)
        g.fillText(caption, x, y)
      }
    }
  }
  function schedule() {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = null
        draw()
      })
  }
  function resize() {
    const px = Math.min(devicePixelRatio || 1, 2.5)
    const oldW = w,
      oldH = h
    w = el.clientWidth
    h = el.clientHeight
    if (!w || !h) return
    if (restore) {
      const { x, y, z } = restore
      yaw = restore.yaw
      pitch = restore.pitch
      cam = { x: x * w, y: y * h, z }
      zoom(Math.round(z * 100))
      previous.restored = true
      restore = null
    } else if (oldW && oldH) cam = { ...cam, x: (cam.x * w) / oldW, y: (cam.y * h) / oldH }
    el.width = Math.round(w * px)
    el.height = Math.round(h * px)
    g.setTransform(px, 0, 0, px, 0, 0)
    sim?.stop()
    sim = place(net, w, h, opt).on('tick', schedule)
    if (!reduced) sim.alpha(0.26).restart()
    draw()
    if (needsFrame && lensState) {
      needsFrame = false
      frame()
    }
    if (net.focus && focus) {
      cam = { x: w / 2 - focus.u + cam.x, y: h / 2 - focus.v + cam.y, z: cam.z }
      draw()
      highlight(focus)
    }
  }
  function point(e) {
    const b = el.getBoundingClientRect()
    return { x: e.clientX - b.left, y: e.clientY - b.top }
  }
  function detect(p) {
    const label = labels.find(
      (l) => Math.abs(l.x - p.x) <= l.width / 2 + 2 && Math.abs(l.y - p.y) < 8,
    )
    if (label) return label.a
    let best,
      min = 1.01
    for (const a of proj) {
      const d = Math.hypot(a.u - p.x, a.v - p.y) / Math.max(6.8, a.R + 3)
      if (d < min) {
        min = d
        best = a
      }
    }
    return best
  }
  function highlight(n) {
    if (n === hover) return
    hover = n
    el.style.cursor = n ? 'pointer' : 'grab'
    tip(
      n
        ? {
            name: n.name,
            color: n.color,
            type: n.type,
            detail: n.detail,
            x: clamp(n.u, 125, w - 125),
            y: n.v < 115 ? n.v + 40 : n.v - 28,
            below: n.v < 115,
          }
        : null,
    )
    schedule()
  }
  function halt() {
    clearTimeout(tour)
    tone?.stop()
    tone = null
    if (opt.haptics && tour) navigator.vibrate?.(0)
    tour = null
  }
  function cancel() {
    halt()
    cancelAnimationFrame(move)
    clearTimeout(settle)
  }
  function update(v) {
    cam = v
    zoom(Math.round(v.z * 100))
    schedule()
  }
  function smooth(to, reset = false, riding = false) {
    if (!riding) cancel()
    else cancelAnimationFrame(move)
    highlight(null)
    const prev = cam,
      Y = yaw,
      P = pitch,
      start = performance.now()
    function run(t) {
      const frac = reduced ? 1 : clamp((t - start) / (riding ? 520 : 260), 0, 1),
        f = 1 - (1 - frac) ** 3
      if (reset) {
        yaw = Y * (1 - f)
        pitch = P * (1 - f)
      }
      update({
        x: prev.x + (to.x - prev.x) * f,
        y: prev.y + (to.y - prev.y) * f,
        z: prev.z + (to.z - prev.z) * f,
      })
      if (frac < 1) move = requestAnimationFrame(run)
    }
    run(start)
  }
  function act(dir) {
    if (dir === 'stop') {
      cancel()
      return
    }
    if (dir === 'fly') {
      cancel()
      const path = flight(net, hover || focus || priority[0])
      tone = opt.sound && !reduced ? cue() : null
      function step() {
        const a = path.shift()
        if (!a || document.hidden || dead) {
          halt()
          return
        }
        focus = a
        tone?.((a.u - w / 2) / (w / 2))
        if (opt.haptics && !reduced) navigator.vibrate?.(18)
        const z = 1.45
        smooth(
          {
            x: ((w / 2 + cam.x - a.u) * z) / cam.z,
            y: ((h / 2 + cam.y - a.v) * z) / cam.z,
            z,
          },
          false,
          true,
        )
        tour = setTimeout(step, 850)
      }
      step()
      return
    }
    if (dir === 'reset') smooth({ x: 0, y: 0, z: 1 }, true)
    else if (dir === 'fit') {
      let x = Math.max(
          1,
          ...nodes.map((a) => Math.abs((a.u - w / 2 - cam.x) / cam.z) + a.rad),
        ),
        y = Math.max(1, ...nodes.map((a) => Math.abs((a.v - h / 2 - cam.y) / cam.z) + a.rad))
      smooth({
        x: 0,
        y: 0,
        z: clamp(Math.min((w - 95) / (2 * x), (h - 76) / (2 * y)), 0.1, 3),
      })
    } else smooth(zoomAt(cam, [0, 0], dir === 0 ? 1 : nextStop(cam.z, dir)))
  }
  function bound() {
    const z = clamp(cam.z, 0.1, 8)
    if (z !== cam.z) smooth(zoomAt(cam, [0, 0], z))
  }
  function magnify(p, z) {
    update(zoomAt(cam, [p.x - w / 2, p.y - h / 2], rubber(z)))
  }
  on(
    el,
    'wheel',
    (e) => {
      e.preventDefault()
      cancel()
      highlight(null)
      const { dx, dy, pinch } = normalizeWheel(e, h)
      if (pinch || e.deltaMode || (!dx && Math.abs(dy) >= 48 && Number.isInteger(dy)))
        magnify(point(e), cam.z * pinchFactor(dy))
      else update({ ...cam, x: cam.x - dx, y: cam.y - dy })
      settle = setTimeout(bound, 140)
    },
    { passive: false },
  )
  let gesture
  on(el, 'gesturestart', (e) => {
    e.preventDefault()
    gesture = cam.z
  })
  on(el, 'gesturechange', (e) => {
    e.preventDefault()
    if (gesture) magnify(point(e), gesture * e.scale)
  })
  on(el, 'gestureend', bound)
  function drop() {
    if (drag?.node) {
      const a = drag.node
      if (!a.pin?.locked) a.fx = a.fy = a.fz = null
      if (net.lab && opt.layout === 'Timeline') a.fy = a.ay
      sim.alpha(0.55).restart()
    }
    drag = null
  }
  function pair() {
    const [a, b] = [...pointers.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: dist(a, b) }
  }
  on(el, 'contextmenu', (e) => e.preventDefault())
  on(el, 'pointerdown', (e) => {
    cancel()
    el.setPointerCapture(e.pointerId)
    const p = point(e)
    pointers.set(e.pointerId, p)
    highlight(null)
    if (pointers.size >= 2) {
      drop()
      pinch = pair()
      return
    }
    const pan = space || e.shiftKey || e.button !== 0 || panMode.current
    drag = { p, init: p, node: pan ? null : detect(p), pan, trail: [] }
    if (net.lab && !pan) {
      if (slice < 100 && Math.abs(p.y - (h * (slice + 100)) / 200) < 10) {
        drag.slice = true
        drag.node = null
      } else if (!drag.node && opt.well) drag.well = true
    }
    el.style.cursor = 'grabbing'
  })
  on(el, 'pointermove', (e) => {
    const p = point(e)
    if (net.lab && opt.lens) {
      center = p
      schedule()
    }
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p)
    if (pinch && pointers.size >= 2) {
      const q = pair()
      cam.x += q.x - pinch.x
      cam.y += q.y - pinch.y
      magnify(q, (cam.z * q.d) / Math.max(1, pinch.d))
      pinch = q
      return
    }
    if (!drag) {
      if (e.pointerType !== 'touch') highlight(detect(p))
      return
    }
    if (!drag.moved && dist(p, drag.init) < 4) return
    drag.moved = true
    if (drag.slice) {
      slice = clamp(Math.round((p.y / h) * 200 - 100), -100, 100)
      schedule()
      return
    }
    if (drag.well) {
      well = p
      schedule()
      return
    }
    const dx = p.x - drag.p.x,
      dy = p.y - drag.p.y,
      a = drag.node
    if (a?.pin?.locked) return
    if (a) {
      const X = dx / a.k,
        Y = dy / a.k
      a.fx = (a.fx ?? a.x) + X * Math.cos(yaw) - Y * Math.sin(pitch) * Math.sin(yaw)
      if (!net.lab || opt.layout !== 'Timeline') a.fy = (a.fy ?? a.y) + Y * Math.cos(pitch)
      a.fz = (a.fz ?? a.z) + X * Math.sin(yaw) + Y * Math.sin(pitch) * Math.cos(yaw)
      sim.alpha(0.65).restart()
    } else if (drag.pan) {
      cam.x += dx
      cam.y += dy
      drag.trail.push([performance.now(), p.x, p.y])
    } else {
      yaw += dx * 0.006
      pitch -= dy * 0.006
    }
    drag.p = p
    schedule()
  })
  function release(e) {
    pointers.delete(e.pointerId)
    if (pinch) {
      pinch = null
      bound()
    }
    if (drag && !drag.moved && drag.node && e.type === 'pointerup') {
      focus = drag.node
      pick(drag.node.action, drag.node, e.altKey)
    }
    if (drag?.slice) onSlice?.(slice)
    if (drag?.pan && !reduced) {
      const inertia = decay(velocity(drag.trail, performance.now()), {
          rate: 0.993,
        }),
        start = performance.now(),
        { x, y } = cam
      const run = (t) => {
        const [dx, dy] = inertia.at(t - start)
        cam.x = x + dx
        cam.y = y + dy
        schedule()
        if (t - start < inertia.duration) move = requestAnimationFrame(run)
      }
      move = requestAnimationFrame(run)
    }
    drop()
    el.style.cursor = 'grab'
  }
  on(el, 'pointerup', release)
  on(el, 'pointercancel', release)
  on(el, 'pointerleave', () => {
    center = null
    highlight(null)
    schedule()
  })
  on(window, 'keydown', (e) => {
    if (
      hasOpenModal() ||
      e.target.closest('input,select,textarea,[contenteditable]') ||
      e.ctrlKey ||
      e.metaKey
    )
      return
    if (e.key === 'Escape') {
      cancel()
      focus = null
      highlight(null)
      schedule()
    }
    if (e.target === el && nodes.length) {
      if (e.key === '[' || e.key === ']') {
        cancel()
        const i = nodes.indexOf(focus)
        focus =
          nodes[
            (i < 0 && e.key === '['
              ? nodes.length - 1
              : i + (e.key === ']' ? 1 : -1) + nodes.length) % nodes.length
          ]
        highlight(focus)
      }
      if (e.key === 'Enter' && focus) pick(focus.action, focus, e.altKey)
      if (e.key.toLowerCase() === 'f' && (hover || focus))
        pick((hover || focus).action, hover || focus, true)
      if (e.shiftKey && e.code === 'Digit2') frame()
    }
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
      space = true
      e.preventDefault()
    }
    if (['Equal', 'Minus'].includes(e.code)) act(e.code === 'Equal' ? 1 : -1)
    if (e.shiftKey && e.code === 'Digit1') act('fit')
    if (e.shiftKey && e.code === 'Digit0') act('reset')
    if (e.target === el && e.key.startsWith('Arrow')) {
      e.preventDefault()
      yaw += e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0
      pitch += e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowDown' ? -0.1 : 0
      schedule()
    }
  })
  on(window, 'keyup', (e) => {
    if (e.code === 'Space') space = false
  })
  on(window, 'blur', () => {
    space = false
  })
  function frame() {
    if (!w) {
      needsFrame = true
      return
    }
    const chosen = lensState ? [...lensState.nodes] : focus ? [focus] : []
    if (chosen.length) smooth(cameraFor(chosen, cam, w, h))
  }
  // Keep the lens and camera intact when the system setting changes.
  const unsubscribe = observeMotion(() => {
    if (motionOff() === reduced) return
    reduced = !reduced
    if (reduced) {
      cancel()
      sim?.stop()
    }
    schedule()
  })
  const ro = new ResizeObserver(resize)
  ro.observe(el)
  zoom(Math.round(cam.z * 100))
  tip(null)
  document.fonts.ready.then(() => {
    if (!dead) schedule()
  })
  return {
    act,
    frame,
    snapshot() {
      return {
        x: cam.x / (w || 1),
        y: cam.y / (h || 1),
        z: clamp(cam.z, 0.1, 8),
        pitch,
        yaw,
      }
    },
    setLens(value, frameIt) {
      if (lensState && !value) focus = null
      lensState = value
      if (value && frameIt) frame()
      schedule()
    },
    dispose() {
      previous.view = {
        cam,
        yaw,
        pitch,
        id: net.lab && focus ? identity(focus) : null,
      }
      hardware?.dispose()
      halt()
      dead = true
      sim?.stop()
      unsubscribe()
      ro.disconnect()
      cancel()
      cancelAnimationFrame(raf)
      events.forEach((f) => f())
    },
  }
}
export function Btn({ title, children, onClick, active, ...attrs }) {
  return (
    <Pressable
      type="button"
      className={'icon' + (active ? ' active' : '')}
      title={title}
      aria-label={title}
      onClick={onClick}
      {...attrs}
    >
      {children}
    </Pressable>
  )
}
export default function Graph({
  net,
  opt,
  onPick,
  help,
  onSlice,
  control,
  initialCamera,
  lensState,
  frameId,
}) {
  const el = useRef(),
    engine = useRef(),
    previous = useRef(new Map()),
    pan = useRef(false)
  const pick = useEffectEvent((...args) => onPick(...args))
  const slice = useEffectEvent((position) => onSlice?.(position))
  useImperativeHandle(control, () => ({
    act: (event) => engine.current?.act(event),
    snapshot: () => engine.current?.snapshot(),
    frame: () => engine.current?.frame(),
  }), [])
  const lastFrame = useRef(frameId)
  const [zoom, setZoom] = useState(100),
    [tip, setTip] = useState(),
    [hand, setHand] = useState(false)
  useEffect(() => {
    const m = mount(
      el.current,
      net,
      opt,
      (...args) => pick(...args),
      setZoom,
      setTip,
      pan,
      previous,
      (position) => slice(position),
      initialCamera,
    )
    engine.current = m
    return () => {
      engine.current = undefined
      m.dispose()
    }
  }, [net, opt, initialCamera])
  useEffect(() => {
    const reframe = frameId !== lastFrame.current
    lastFrame.current = frameId
    engine.current?.setLens(lensState, reframe)
  }, [lensState, frameId, net, opt])
  const act = (v) => engine.current?.act(v)
  return (
    <div className="graph" data-layout={opt.layout}>
      <canvas
        tabIndex={0}
        ref={el}
        data-layout={opt.layout}
        data-nodes={net.nodes.length}
        data-edges={net.links.length}
        aria-label={
          net.lab
            ? '3D graph. Brackets select, Enter opens, Escape stops. Arrows rotate.'
            : '3D graph. Brackets select, F focuses, Enter opens. Arrows rotate.'
        }
      />
      {tip && (
        <div
          role="status"
          aria-live="polite"
          className={'tip' + (tip.below ? ' below' : '')}
          style={{ left: tip.x, top: tip.y }}
        >
          <div className="tipHeading">
            <NodeAvatar color={tip.color} size={28} />
            <div>
              <small>{tip.type}</small>
              <strong>{tip.name}</strong>
            </div>
          </div>
          {tip.detail && <span>{tip.detail}</span>}
        </div>
      )}
      <footer>
        <div className="stats">
          <Box />
          {compact(net.nodes.length)} {net.nodes.length === 1 ? 'node' : 'nodes'} <span>{compact(net.links.length)} {net.links.length === 1 ? 'link' : 'links'}</span>
        </div>
        <div className="row tools">
          {net.lab && (
            <>
              <Btn title="Fly path" onClick={() => act('fly')}>
                <Play />
              </Btn>
              <Btn title="Stop flight" onClick={() => act('stop')}>
                <Square />
              </Btn>
            </>
          )}
          <Btn
            title="Rotate graph"
            active={!hand}
            onClick={() => {
              pan.current = false
              setHand(false)
            }}
          >
            <Orbit />
          </Btn>
          <Btn
            title="Pan graph"
            active={hand}
            onClick={() => {
              pan.current = true
              setHand(true)
            }}
          >
            <Hand />
          </Btn>
          <Btn title="Reset view (Shift 0)" onClick={() => act('reset')}>
            <RotateCcw />
          </Btn>
        </div>
        <div className="row">
          <Btn title="Zoom out" onClick={() => act(-1)}>
            <Minus />
          </Btn>
          <Pressable className="percentage" onClick={() => act(0)} title="Actual size">
            {zoom}%
          </Pressable>
          <Btn title="Zoom in" onClick={() => act(1)}>
            <Plus />
          </Btn>
          <Btn title="Fit graph (Shift 1)" onClick={() => act('fit')}>
            <Scan />
          </Btn>
          <Btn title="Graph guide" onClick={help}>
            <CircleHelp />
          </Btn>
        </div>
      </footer>
    </div>
  )
}
