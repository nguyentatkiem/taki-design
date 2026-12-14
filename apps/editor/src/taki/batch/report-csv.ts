// Quote filenames as spreadsheet text, including names that begin with a formula character.
function csvText(value:string) {
  const literal=/^\s*[=+@-]|^[\t\r\n]/.test(value)?"'"+value:value
  return '"'+literal.replaceAll('"','""')+'"'
}
export function spreadsheetCsv(rows:string[][]) {
  return '\uFEFF'+rows.map(row=>row.map(csvText).join(',')).join('\r\n')+'\r\n'
}
