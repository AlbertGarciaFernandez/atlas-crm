// TASS-01 · Travelers and requested products, shared by the agency intake and the customer request form.
// Children get one age field each; Disney, Universal and cruise get their own fields when selected.
import {useState} from 'react';
import {
  inquiryProducts,
  isBlockProduct,
  productBlocks,
  type InquiryBrief,
  type ProductDetails,
} from '../../../src/sales.ts';

const productLabel: Record<string, string> = {
  disney: 'Disney',
  universal: 'Universal',
  cruise: 'Cruise',
  hotel: 'Hotel',
  flight: 'Flight',
  transfer: 'Transfer',
  activity: 'Activity',
  insurance: 'Insurance',
  other: 'Tailor-made / other',
};

/** Read the child ages and product blocks this component rendered. Blank ages everywhere = ages unknown. */
export function readBriefExtras(
  f: FormData,
): Pick<InquiryBrief, 'children' | 'childAges' | 'products' | 'productDetails'> {
  const children = Number(f.get('children') ?? 0);
  const ages = f.getAll('childAge').map((v) => String(v).trim());
  const products = f.getAll('products').map(String);
  const productDetails: ProductDetails = {};
  for (const p of products) {
    if (!isBlockProduct(p)) continue;
    productDetails[p] = Object.fromEntries(
      productBlocks[p].map((field) => [field.key, String(f.get(`pd.${p}.${field.key}`) ?? '')]),
    );
  }
  return {
    children,
    // Partly filled ages reach the domain as they are, so it can explain what is missing.
    childAges: ages.every((a) => a === '')
      ? undefined
      : ages.map((a) => (a === '' ? NaN : Number(a))),
    products,
    productDetails,
  };
}

export function BriefFields({
  brief,
  requireAges = false,
}: {
  brief?: Pick<InquiryBrief, 'children' | 'childAges' | 'products' | 'productDetails'>;
  requireAges?: boolean;
}) {
  const [children, setChildren] = useState(brief?.children ?? 0),
    [products, setProducts] = useState<string[]>(brief?.products ?? []);
  const toggle = (p: string, on: boolean) =>
    setProducts((list) => (on ? [...list, p] : list.filter((x) => x !== p)));
  return (
    <>
      <div className="fields">
        <label>
          Children
          <input
            name="children"
            type="number"
            min={0}
            max={12}
            value={children}
            onChange={(e) => setChildren(Math.max(0, Math.min(12, Number(e.target.value) || 0)))}
            required
          />
        </label>
        {Array.from({length: children}, (_, i) => (
          <label key={i}>
            Age of child {i + 1}
            <input
              name="childAge"
              type="number"
              min={0}
              max={17}
              required={requireAges}
              defaultValue={brief?.childAges?.[i]}
              placeholder={requireAges ? '' : 'Unknown'}
            />
          </label>
        ))}
      </div>
      {!requireAges && children > 0 && !brief?.childAges?.length && brief?.children ? (
        <p className="small-note">Ages were not recorded for this inquiry. Add them if known.</p>
      ) : null}
      <fieldset>
        <legend>Requested products{requireAges ? '' : ' (optional)'}</legend>
        <div className="product-checks">
          {inquiryProducts.map((p) => (
            <label key={p} className="check">
              <input
                type="checkbox"
                name="products"
                value={p}
                checked={products.includes(p)}
                onChange={(e) => toggle(p, e.target.checked)}
                aria-label={p}
              />
              {productLabel[p] ?? p}
            </label>
          ))}
        </div>
      </fieldset>
      {products.filter(isBlockProduct).map((p) => (
        <fieldset key={p} className="product-block">
          <legend>{productLabel[p]} request</legend>
          <div className="fields">
            {productBlocks[p].map((field) => (
              <label key={field.key}>
                {field.label}
                <input
                  name={`pd.${p}.${field.key}`}
                  defaultValue={brief?.productDetails?.[p]?.[field.key]}
                  maxLength={120}
                  {...(field.kind === 'count'
                    ? {type: 'number', min: 1, max: 30, inputMode: 'numeric' as const}
                    : {})}
                />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </>
  );
}
