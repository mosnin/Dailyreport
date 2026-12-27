// Human-readable interchange for reviewed Page exports. Text is data only.
export function parsePage(markdown) {
  const keys = ['field', 'phases', 'systems', 'subsystems', 'objectives']
  const stack = []
  let field
  const finish = () => {
    const current = stack.at(-1)
    if (!current) return
    current.context = current.context.trim()
    if (!current.context) throw Error('Missing context for ' + current.title)
    if (stack.length === 5 && !current.rubric)
      throw Error('Missing Rubric: line for ' + current.title)
  }
  for (const [i, line] of markdown
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .entries()) {
    const match = line.match(/^(#{1,5})\s+(.+)$/)
    if (match) {
      finish()
      const depth = match[1].length
      if (depth > stack.length + 1) throw Error('Skipped level on line ' + (i + 1))
      const node = { title: match[2].trim(), context: '' }
      if (depth === 1) {
        if (field) throw Error('Import one field at a time')
        field = node
      } else (stack[depth - 2][keys[depth - 1]] ??= []).push(node)
      stack.length = depth - 1
      stack.push(node)
    } else if (stack.length) {
      const n = stack.at(-1)
      if (stack.length === 5 && /^Rubric:/i.test(line)) {
        if (n.rubric) throw Error('Repeated rubric on line ' + (i + 1))
        n.rubric = line.slice(7).trim()
      } else n.context += line + '\n'
    } else if (line.trim()) throw Error('Begin with # Field')
  }
  finish()
  if (!field) throw Error('No field heading')
  return { field }
}
