export const SIZES=['XXS','XS','S','M','L','XL'];
export const RU={XXS:40,XS:42,S:44,M:46,L:48,XL:50};
import {getProduct} from './products.mjs?v=10';
export function price(size,scenario='equal',productId='women'){return getProduct(productId).price+(scenario==='different'&&size==='M'?4000:0);}
export function amounts(cart,variant,scenario='equal',productId='women'){
  const prices=[...new Set(cart)].map(size=>price(size,scenario,productId));
  const total=prices.reduce((sum,value)=>sum+value,0);
  const prepay=variant==='B'&&prices.length>1?total-Math.max(...prices):0;
  return {total,prepay,later:total-prepay};
}
export function settlement(kept,paid,scenario='equal',productId='women'){const value=kept.reduce((s,x)=>s+price(x,scenario,productId),0);return {value,due:Math.max(0,value-paid),refund:Math.max(0,paid-value)};}
