const pairs = [
  ['alpaca', 'ant'], ['bear', 'bee'], ['cat', 'crab'], ['dolphin', 'duck'],
  ['elephant', 'eagle'], ['fox', 'frog'], ['giraffe', 'gorilla'], ['hedgehog', 'hippo'],
  ['iguana', 'ibex'], ['jellyfish', 'jaguar'], ['koala', 'kangaroo'], ['lion', 'lobster'],
  ['monkey', 'moose'], ['nightingale', 'newt'], ['otter', 'owl'], ['penguin', 'panda'],
  ['quetzal', 'quail'], ['rabbit', 'raccoon'], ['seal', 'shark'], ['tiger', 'turtle'],
  ['unicorn', 'urial'], ['viper', 'vole'], ['whale', 'wolf'], ['xerus', 'x-ray-fish'],
  ['yak', 'yabby'], ['zebra', 'zebu'],
]

function animal(id) {
  return { id, name: id === 'x-ray-fish' ? 'X-ray fish' : id[0].toUpperCase() + id.slice(1) }
}

export const ANIMALS = Object.fromEntries(pairs.map(pair => [pair[0][0], pair.map(animal)]))

export function animalFor(firstName, taken = new Set()) {
  const key = firstName.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()[0]
  const options = ANIMALS[key] ?? [animal('dodo')]
  const free = options.find(({ id }) => !taken.has(id))
  if (free) return { ...free }
  // Keep a distinct reservation for each reused picture so ids remain valid filenames.
  const { id, name } = options[0]
  let n = 2
  while (taken.has(`${id}:${n}`)) n++
  taken.add(`${id}:${n}`)
  return { id, name: `${name} ${n}` }
}
