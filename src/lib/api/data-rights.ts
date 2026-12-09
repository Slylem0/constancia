export function dataExportFilename(date: Date) {
  return `constancia-my-data-${date.toISOString().slice(0, 10)}.json`
}

export function downloadDataExport(data: unknown) {
  const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = dataExportFilename(new Date())
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
