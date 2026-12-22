import React,{createContext,useContext,useEffect,useState} from 'react';
import {api} from './api';
const Context=createContext(null);
export function StateProvider({children}){
 const [user,setUser]=useState(null),[authLoading,setAuthLoading]=useState(true),[settings,setSettings]=useState(null),[products,setProducts]=useState([]),[error,setError]=useState(''),[pendingSignup,setPendingSignup]=useState(null);
 const [cart,setCart]=useState(()=>{try{return JSON.parse(localStorage.getItem('zb_cart')||'{}')}catch{return {}}});
 async function refreshStore(){try{const [p,s]=await Promise.all([api('/products'),api('/settings')]);setProducts(p);setSettings(s);setError('')}catch(e){setError(e.message)}}
 useEffect(()=>{api('/auth/me').then(r=>setUser(r.user)).catch(()=>{}).finally(()=>setAuthLoading(false));refreshStore()},[]);
 useEffect(()=>{localStorage.setItem('zb_cart',JSON.stringify(cart))},[cart]);
 function changeCart(id,quantity){setCart(old=>{const n={...old};if(quantity<=0)delete n[id];else n[id]=Math.min(50,quantity);return n})}
 function addCart(id){setCart(old=>({...old,[id]:Math.min(50,(old[id]||0)+1)}))}
 const cartItems=Object.entries(cart).map(([id,quantity])=>({...products.find(p=>p._id===id),_id:id,quantity})).filter(x=>x.name);
 const subtotal=cartItems.reduce((s,p)=>s+p.pricePaise*p.quantity,0);
 const count=Object.values(cart).reduce((s,q)=>s+Number(q),0);
 async function logout(){await api('/auth/logout',{method:'POST'});setUser(null);setPendingSignup(null)}
 return <Context.Provider value={{user,setUser,authLoading,settings,products,error,refreshStore,pendingSignup,setPendingSignup,cart,cartItems,changeCart,addCart,clearCart:()=>setCart({}),subtotal,count,logout}}>{children}</Context.Provider>
}
export const useStore=()=>useContext(Context);
