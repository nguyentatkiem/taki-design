import readSheet from 'read-excel-file'

// Some writers serialize an empty string as an inline cell with no <is> child.
// Normalize only these cells on the exceptional path. Keep the user's file intact.
export async function workbookSheet(file:File,sheet:string) {
  try {return await readSheet(file,{sheet})}
  catch (error) {
    if (!(error instanceof Error) || !error.message.startsWith('Unsupported "inline string" cell value structure')) throw error
    const {default:JSZip}=await import('jszip')
    const zip=await JSZip.loadAsync(file)
    let changed=false
    for (const entry of zip.file(/^xl\/worksheets\/[^/]+\.xml$/)) {
      const xml=new DOMParser().parseFromString(await entry.async('string'),'application/xml')
      const cells=Array.from(xml.getElementsByTagNameNS(xml.documentElement.namespaceURI,'c'))
      const empty=cells.filter(c=>c.getAttribute('t')==='inlineStr'&&!c.firstElementChild&&!c.textContent?.trim())
      if (!empty.length) continue
      for (const c of empty) c.removeAttribute('t')
      zip.file(entry.name,new XMLSerializer().serializeToString(xml))
      changed=true
    }
    if (!changed) throw error
    return readSheet(await zip.generateAsync({type:'arraybuffer'}),{sheet})
  }
}
