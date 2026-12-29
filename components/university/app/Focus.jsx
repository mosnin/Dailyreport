'use client'
import { Input, Picker } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { useState, useMemo, useRef } from 'react'
import { X, ArrowUpRight } from '@/components/icons'
import { identify, neighborhood } from '../lib/explore/navigation'
export const emptyLens = { start: '', end: '', hops: 1, isolate: false }
export function useLens(net, initial) {
  const control = useRef()
  const [lens, update] = useState(initial?.lens || emptyLens)
  const [frameId, bump] = useState(0)
  const keys = useMemo(() => identify(net), [net])
  const state = useMemo(() => neighborhood(net, lens), [net, lens])
  function set(next, frame = true) {
    update(next)
    if (frame) bump((n) => n + 1)
  }
  function pick(node, from = false) {
    const key = keys.get(node)
    if (!key) return
    if (!from && state?.start && state.start !== node && !state.end) set({ ...lens, end: key })
    else set({ ...lens, start: key, end: '' })
  }
  function clear() {
    set(emptyLens, false)
    control.current?.act('fit')
  }
  return {
    control,
    keys,
    state,
    pick,
    set,
    clear,
    lens,
    props: {
      control,
      lensState: state,
      initialCamera: initial?.camera,
      frameId,
    },
  }
}
function FindNode({ label, net, skip, onPick }) {
  const [text, type] = useState('')
  const hits = useMemo(
    () =>
      net.nodes
        .filter((n) => n !== skip && n.name.toLowerCase().includes(text.trim().toLowerCase()))
        .sort(
          (a, b) =>
            Number(b.name.toLowerCase() === text.toLowerCase()) -
              Number(a.name.toLowerCase() === text.toLowerCase()) || b.r - a.r,
        )
        .slice(0, 7),
    [net, skip, text],
  )
  const choose = (n) => {
    onPick(n)
    type('')
  }
  return (
    <div>
      <label>
        {label}
        <Input
          className="field"
          type="search"
          placeholder="Find by name"
          value={text}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && hits[0]) {
              e.preventDefault()
              choose(hits[0])
            }
          }}
        />
      </label>
      {text &&
        hits.map((n) => (
          <Pressable className="deskLine" key={n.i} onClick={() => choose(n)}>
            <span>{n.name}</span>
            <small>{n.type}</small>
          </Pressable>
        ))}
      {text && !hits.length && <p>No matches in the visible graph.</p>}
    </div>
  )
}
export function FocusPanel({ net, focus, open }) {
  const { state: s, lens, pick, set, control } = focus
  return (
    <div className="deskFields">
      <h3>Focus a connection</h3>
      <p>
        Choose two points to see the shortest path between them. The path can follow links in either direction.
      </p>
      {s ? (
        <>
          <Pressable className="deskLine" onClick={() => open(s.start)}>
            <strong>{s.start.name}</strong>
            <ArrowUpRight />
          </Pressable>
          {s.end ? (
            <>
              <Pressable className="deskLine" onClick={() => set({ ...lens, end: '' })}>
                {s.end.name}
                <X />
              </Pressable>
              <p role="status">
                {s.connected
                  ? s.path.length +
                    (s.path.length === 1 ? ' step' : ' steps') +
                    ' between nodes'
                  : 'No path in this graph.'}
              </p>
              {s.path.map(({ a, b, link }, i) => (
                <Pressable className="deskPath" key={i} onClick={() => open(b)}>
                  <small>
                    {i + 1} · {link.kind}
                  </small>
                  {a.name} {link.source === a ? '→' : '←'} {b.name}
                </Pressable>
              ))}
            </>
          ) : (
            <>
              <label>
                Neighborhood
                <Picker
                  className="field"
                  value={lens.hops}
                  onChange={(e) => set({ ...lens, hops: +e.target.value })}
                >
                  {[1, 2, 3].map((n) => (
                    <option value={n} key={n}>
                      {n} {n === 1 ? 'step' : 'steps'}
                    </option>
                  ))}
                </Picker>
              </label>
              <FindNode
                label="Trace a path to"
                net={net}
                skip={s.start}
                onPick={(n) => pick(n)}
              />
            </>
          )}
          <label className="deskCheck">
            <Input
              type="checkbox"
              checked={lens.isolate}
              onChange={(e) => set({ ...lens, isolate: e.target.checked }, false)}
            />
            Hide unrelated nodes
          </label>
          <p>
            {s.nodes.size} of {net.nodes.length} {net.nodes.length === 1 ? 'node' : 'nodes'} · {s.edges.size} {s.edges.size === 1 ? 'link' : 'links'}
          </p>
          <div className="row spread">
            <Pressable onClick={() => control.current?.frame()}>Fit selection</Pressable>
            <Pressable onClick={focus.clear}>Clear focus</Pressable>
          </div>
        </>
      ) : (
        <>
          <FindNode label="Start node" net={net} onPick={(n) => pick(n, true)} />
          <small>
            On the graph, press [ or ] to move between points and F to focus. Shift + 2 fits the selection.
          </small>
        </>
      )}
    </div>
  )
}
