// Reports adds editorial material around the versioned Applied IQ curriculum.
// Keep the shared tree, titles and objective contexts stable across imports.
import { subjects, template as original } from './examples.mjs'
import { seminar } from './seminars.mjs'
import { chapters, topics } from './syllabus.mjs'

export { subjects }

const editions = new Map()

function build(subject, indexChanges = false) {
  const field = original(subject)
  function revise(page, key, text) {
    if (indexChanges) {
      editions.set(field.title + '/' + page.title, {
        context: page.context, rubric: page.rubric,
        revision: { [key]: text },
      })
    }
    page[key] = text
  }
  field.phases.forEach((phase, i) => {
    const [system] = phase.systems
    const chapter = chapters[system.title]
    revise(phase, 'context', chapter.overview + seminar(field.title, i))
    revise(system, 'context', chapter.question)
    const row = subject[2][i]
    system.subsystems.forEach((branch, j) => {
      const section = topics[row[j === 0 ? 3 : 5]]
      revise(branch, 'context', section.context)
      branch.objectives.forEach((page, k) => revise(page, 'rubric', section.criteria[k]))
    })
  })
  return field
}

for (const subject of subjects) build(subject, true)

export function template(subject) {
  return build(subject)
}

// A previous starter can show the current reading without rewriting any event.
// Never project new text onto an edited note, an assessment or the history view.
export function readingCopy(page, field, historical = false) {
  if (historical || !page || !field || page.type === 'field') return page
  const match = editions.get(field.title + '/' + page.title)
  if (!match || match.context !== page.context || (match.rubric || '') !== (page.rubric || '')) return page
  return { ...page, ...match.revision }
}

export function starterObjective(page, field) {
  if (page?.type !== 'objective' || !field) return false
  const match = editions.get(field.title + '/' + page.title)
  return !!match && match.context === page.context &&
    (page.rubric === match.rubric || page.rubric === match.revision.rubric)
}

export function matchesReading(page, graph, query, historical = false) {
  const search = query.trim().toLocaleLowerCase()
  if (!search) return true
  const { title, context, rubric } = readingCopy(page, graph.index.get(page.path[0]), historical)
  return [title, context, rubric].some(value => value?.toLocaleLowerCase().includes(search))
}
