import { PROVINCES } from "@/lib/validation";

/** Street address inputs. Names match addressSchema. */
export function AddressFields({ defaults }: { defaults?: Partial<Record<string, string>> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="label sm:col-span-2">
        Street address
        <input name="line1" required autoComplete="address-line1" className="field" defaultValue={defaults?.line1} />
      </label>
      <label className="label sm:col-span-2">
        Apartment, complex or unit (optional)
        <input name="line2" autoComplete="address-line2" className="field" defaultValue={defaults?.line2} />
      </label>
      <label className="label">
        Suburb
        <input name="suburb" autoComplete="address-level3" className="field" defaultValue={defaults?.suburb} />
      </label>
      <label className="label">
        City or town
        <input name="city" required autoComplete="address-level2" className="field" defaultValue={defaults?.city} />
      </label>
      <label className="label">
        Province
        <select name="province" required className="field" defaultValue={defaults?.province ?? ""}>
          <option value="" disabled>Choose…</option>
          {PROVINCES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <label className="label">
        Postal code
        <input name="postalCode" required inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="postal-code" className="field" defaultValue={defaults?.postalCode} />
      </label>
    </div>
  );
}
