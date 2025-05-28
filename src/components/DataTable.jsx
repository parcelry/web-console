import React from 'react'

// Generic table: columns = [{ key, title, render?, align? }]
class DataTable extends React.Component {
  renderCell(column, row) {
    if (column.render) {
      return column.render(row)
    }
    const value = row[column.key]
    return value === null || value === undefined ? '-' : String(value)
  }

  render() {
    const { columns, rows, rowKey, emptyText, onRowClick } = this.props
    if (!rows || rows.length === 0) {
      return <div className="state state-text">{emptyText || 'Nothing to show'}</div>
    }
    return (
      <table className="table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={column.align === 'right' ? 'num' : undefined}>
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row[rowKey || 'id']}
              className={onRowClick ? 'row-link' : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((column) => (
                <td key={column.key} className={column.align === 'right' ? 'num' : undefined}>
                  {this.renderCell(column, row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    )
  }
}

export default DataTable
