import {describe, expect, it} from 'vitest'
import {sheetNumber, tableChartData} from '../src/doc/chart-data'
import {parseSheetGrid} from '../src/vendor/canvix/src/lib/templates/fields'

describe('spreadsheet values', () => {
  it.each([
    ['-12,5', -12.5], ['1.250,75', 1250.75], ['1,250.75', 1250.75],
    ['1.234.567', 1234567], ['1,234,567', 1234567], ['1.234', 1.234],
    [',25', 0.25], ['', 0], ['12,34.56', NaN], ['1.25.50', NaN],
  ])('reads %s as %s', (raw, expected) => {
    expect(sheetNumber(String(raw))).toBe(expected)
  })

  it('retains blank headers, empty cells, quoted newlines and tabs from Excel', () => {
    expect(parseSheetGrid('\tQ1\tQ2\r\n"A\tB"\t1\t\r\n\r\n"A\nB"\t2\t3\r\n')).toEqual([
      ['', 'Q1', 'Q2'], ['A\tB', '1', ''], [''], ['A\nB', '2', '3'],
    ])
  })

  it('rejects extra values rather than dropping chart data', () => {
    expect(tableChartData([['', 'Total'], ['A', '1', '5']])).toBeNull()
  })
})
