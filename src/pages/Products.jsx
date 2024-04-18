import React from 'react';
import api, { getErrorMessage } from '../services/api';

const EMPTY = { sku: '', name: '', price: '', weight_grams: '', length_mm: '', width_mm: '', height_mm: '' };

class Products extends React.Component {
  state = { loading: true, error: null, items: [], form: null, formError: null };

  componentDidMount() {
    this.load();
  }

  load = () => {
    api
      .get('/v1/products', { params: { limit: 200 } })
      .then((r) => this.setState({ loading: false, error: null, items: r.data.items }))
      .catch((err) => this.setState({ loading: false, error: getErrorMessage(err, 'Could not load products.') }));
  };

  edit(product) {
    this.setState({
      formError: null,
      form: product ? { ...product, price: (product.unit_price_cents / 100).toFixed(2) } : { ...EMPTY },
    });
  }

  save = (e) => {
    e.preventDefault();
    const f = this.state.form;
    const body = {
      name: f.name,
      unit_price_cents: Math.round(parseFloat(String(f.price).replace(',', '.')) * 100),
      currency: f.currency || 'EUR',
      weight_grams: parseInt(f.weight_grams, 10),
      length_mm: parseInt(f.length_mm, 10),
      width_mm: parseInt(f.width_mm, 10),
      height_mm: parseInt(f.height_mm, 10),
    };
    const call = f.id ? api.patch('/v1/products/' + f.id, body) : api.post('/v1/products', { ...body, sku: f.sku });
    call
      .then(() => {
        this.setState({ form: null });
        this.load();
      })
      .catch((err) => this.setState({ formError: getErrorMessage(err, 'Could not save the product.') }));
  };

  renderInput(field, label) {
    const form = this.state.form;
    return (
      <div className="form-row">
        <label htmlFor={'p-' + field}>{label}</label>
        <input
          id={'p-' + field}
          value={form[field]}
          disabled={field === 'sku' && Boolean(form.id)}
          onChange={(e) => this.setState({ form: { ...form, [field]: e.target.value } })}
        />
      </div>
    );
  }

  render() {
    const { loading, error, items, form, formError } = this.state;
    if (form) {
      return (
        <form onSubmit={this.save}>
          <h2>{form.id ? 'Edit ' + form.sku : 'New product'}</h2>
          {formError && <p className="error">{formError}</p>}
          {this.renderInput('sku', 'SKU')}
          {this.renderInput('name', 'Name')}
          {this.renderInput('price', 'Unit price')}
          {this.renderInput('weight_grams', 'Weight (g)')}
          {this.renderInput('length_mm', 'Length (mm)')}
          {this.renderInput('width_mm', 'Width (mm)')}
          {this.renderInput('height_mm', 'Height (mm)')}
          <button type="submit">Save</button>{' '}
          <button type="button" onClick={() => this.setState({ form: null })}>
            Cancel
          </button>
        </form>
      );
    }
    return (
      <div>
        <h2>Products</h2>
        <p>
          <button type="button" onClick={() => this.edit(null)}>
            New product
          </button>
        </p>
        {error && <p className="error">{error}</p>}
        {loading ? (
          <p>Loading...</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Name</th>
                <th className="num">Price</th>
                <th className="num">Weight (g)</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>{p.sku}</td>
                  <td>{p.name}</td>
                  <td className="num">{(p.unit_price_cents / 100).toFixed(2)}</td>
                  <td className="num">{p.weight_grams}</td>
                  <td>
                    <button type="button" onClick={() => this.edit(p)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  }
}

export default Products;
