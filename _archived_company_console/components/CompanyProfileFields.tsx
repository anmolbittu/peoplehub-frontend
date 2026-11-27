import type { CompanyProfile } from "../services/saasService";

export const EMPTY_PROFILE:CompanyProfile={
  countryCode:"IN",currencyCode:"INR",legalName:"",industry:"",companyEmail:"",
  phone:"",website:"",addressLine1:"",addressLine2:"",city:"",stateName:"",
  postalCode:"",pan:"",gstin:"",tan:"",cin:"",
};
const fields: {key:keyof CompanyProfile;label:string;max:number;placeholder?:string}[]=[
  {key:"legalName",label:"Legal company name",max:180},
  {key:"industry",label:"Industry",max:100,placeholder:"IT / Retail / Manufacturing"},
  {key:"companyEmail",label:"Company email",max:150},
  {key:"phone",label:"Phone",max:30},
  {key:"website",label:"Website",max:250,placeholder:"https://example.com"},
  {key:"addressLine1",label:"Address line 1",max:255},
  {key:"addressLine2",label:"Address line 2",max:255},
  {key:"city",label:"City",max:100},
  {key:"stateName",label:"State",max:100},
  {key:"postalCode",label:"PIN / Postal code",max:20},
  {key:"countryCode",label:"Country (ISO)",max:2},
  {key:"currencyCode",label:"Currency (ISO)",max:3},
  {key:"pan",label:"PAN (optional)",max:10},
  {key:"gstin",label:"GSTIN (optional)",max:15},
  {key:"tan",label:"TAN (optional)",max:10},
  {key:"cin",label:"CIN / LLPIN (optional)",max:30},
];
export function CompanyProfileFields({profile,onChange}: {
  profile:CompanyProfile;onChange:(next:CompanyProfile)=>void;
}) {
  return <div className="grid gap-3 sm:grid-cols-2">
    {fields.map(({key,label,max,placeholder})=><label key={key} className="block text-sm font-medium text-slate-700">{label}
      <input maxLength={max} type={key==="companyEmail"?"email":"text"}
        value={profile[key]??""} placeholder={placeholder}
        onChange={e=>onChange({...profile,[key]:e.target.value})}
        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"/>
    </label>)}
  </div>;
}
