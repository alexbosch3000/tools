// The single screen: shows the tool named in the address (#/<id>) and recomputes its result while the user types.
import { findTool, searchTools, TOOLS } from '../registry.ts'
import { defaultOptions, runTool, ToolError, type OptionValues, type Result, type Tool } from '../tool.ts'
import { copyButton, copyWithFeedback } from './clipboard.ts'
import { byId, element } from './dom.ts'

interface State {
  input: string
  options: OptionValues
}

const RECOMPUTE_DELAY_MS = 150

const search = byId<HTMLInputElement>('search')
const input = byId<HTMLTextAreaElement>('input')
const text = byId<HTMLTextAreaElement>('text')
const rows = byId('rows')
const copy = byId<HTMLButtonElement>('copy')
const reuse = byId<HTMLButtonElement>('reuse')

// Kept in memory only: each tool finds its input again until the page is closed.
const states = new Map<Tool, State>()
let tool = TOOLS[0]
let state = stateOf(tool)
// The text area turns CRLF into LF, so the result to copy is kept apart from what is displayed.
let result = ''
let timer: number | undefined

function stateOf(target: Tool): State {
  let found = states.get(target)
  if (!found) {
    found = { input: '', options: defaultOptions(target) }
    states.set(target, found)
  }
  return found
}

function openFromAddress(): void {
  clearTimeout(timer)
  tool = findTool(location.hash.replace('#/', '')) ?? TOOLS[0]
  state = stateOf(tool)
  document.title = `${tool.name} - swiss-knife`
  byId('name').textContent = tool.name
  byId('summary').textContent = tool.summary
  input.value = state.input
  renderOptions()
  renderNavigation()
  compute()
}

function renderNavigation(): void {
  const found = searchTools(search.value)
  const categories = [...new Set(found.map(({ category }) => category))]
  const groups = categories.map((category) =>
    element('section', {}, [
      element('h2', { textContent: category }),
      ...found.filter((item) => item.category === category).map((item) => {
        const link = element('a', { href: `#/${item.id}`, textContent: item.name })
        if (item === tool) link.setAttribute('aria-current', 'page')
        return link
      }),
    ]),
  )
  byId('nav').replaceChildren(...(groups.length > 0 ? groups : [element('p', { textContent: 'Aucun outil trouvé.' })]))
}

function renderOptions(): void {
  const fields = tool.options.map(({ id, label, choices }) => {
    const select = element('select', {}, choices.map(({ value, label: name }) => element('option', { value, textContent: name })))
    select.value = state.options[id]
    select.addEventListener('change', () => {
      state.options[id] = select.value
      compute()
    })
    return element('label', {}, [label, select])
  })
  byId('options').replaceChildren(...fields)
}

function compute(): void {
  try {
    render(runTool(tool, state.input, state.options))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    render({ output: '' }, error instanceof ToolError ? message : `Erreur inattendue : ${message}`)
  }
}

function render({ output, notes = [] }: Result, error?: string): void {
  const isText = typeof output === 'string'
  result = isText ? output : ''
  text.value = result
  text.hidden = !isText
  rows.hidden = isText
  copy.hidden = reuse.hidden = !isText
  copy.disabled = reuse.disabled = result === ''
  input.setAttribute('aria-invalid', String(error !== undefined))
  rows.replaceChildren(
    ...(isText ? [] : output).map(({ label, value }) =>
      element('div', {}, [
        element('dt', { textContent: label }),
        element('dd', {}, [element('code', { textContent: value }), copyButton(label, value)]),
      ]),
    ),
  )
  byId('messages').replaceChildren(
    ...(error === undefined ? [] : [element('p', { className: 'error', textContent: error })]),
    ...notes.map((note) => element('p', { textContent: note })),
  )
}

function setInput(value: string): void {
  state.input = value
  input.value = value
  compute()
}

input.addEventListener('input', () => {
  state.input = input.value
  clearTimeout(timer)
  timer = setTimeout(compute, RECOMPUTE_DELAY_MS)
})
byId('example').addEventListener('click', () => setInput(tool.example))
byId('clear').addEventListener('click', () => {
  setInput('')
  input.focus()
})
reuse.addEventListener('click', () => setInput(result))
copy.addEventListener('click', () => void copyWithFeedback(copy, result))
search.addEventListener('input', renderNavigation)
search.addEventListener('keydown', (event) => {
  const [first] = searchTools(search.value)
  if (event.key !== 'Enter' || !first) return
  search.value = ''
  if (first === tool) renderNavigation()
  else location.hash = `#/${first.id}`
  input.focus()
})
window.addEventListener('hashchange', openFromAddress)

openFromAddress()
