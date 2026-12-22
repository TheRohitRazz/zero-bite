import React from 'react';
import {Link,NavLink,Navigate,Outlet,useLocation} from 'react-router-dom';
import {ShoppingBag,UserRound,LogOut,LayoutDashboard,Leaf,ArrowRight,Package,Menu} from 'lucide-react';
import {useStore} from '../state';
import {money} from '../api';
export const Brand=()=> <Link to="/" className="brand"><span className="brandmark"><Leaf size={22}/></span>zero<span>bite.</span></Link>;
export const ErrorBox=({error})=>error?<div role="alert" className="notice error">{error}</div>:null;
export const Loading=()=> <div className="empty">Loading…</div>;
export const Status=({value})=><span className={'status '+(['Paid','Delivered','Confirmed','Verified','Available'].includes(value)?'good':['Expired','Cancelled','Refunded','Blocked','Unavailable'].includes(value)?'bad':'')}>{value}</span>;
export function Layout(){
 const {user,count,logout,settings}=useStore();
 return <><div className="announcement">Local delivery only · Fresh crunch, closer to home</div><header className="header"><div className="navwrap"><Brand/><nav><NavLink to="/" end>Home</NavLink><NavLink to="/shop">Shop snacks</NavLink>{user&&<NavLink to="/orders">My orders</NavLink>}</nav><div className="navactions">{user?.role==='Admin'&&<Link className="iconlink" to="/admin" title="Admin dashboard"><LayoutDashboard size={20}/><span>Admin</span></Link>}{user?<><Link className="iconlink" to="/account" title="Account"><UserRound size={20}/><span>{user.name.split(' ')[0]}</span></Link><button type="button" className="iconbtn" title="Sign out" onClick={()=>logout().catch(()=>alert('Could not sign out'))}><LogOut size={20}/></button></>:<Link to="/login" className="iconlink"><UserRound size={20}/><span>Sign in</span></Link>}<Link className="cartlink" to="/cart"><ShoppingBag size={19}/><span>{count}</span></Link></div></div></header><main className="main"><Outlet/></main><footer><div><Brand/><p>Banana chips & crunchy snacks, delivered locally.</p></div><div><b>Need help?</b>{settings?.supportPhone?<a href={'tel:'+settings.supportPhone}>{settings.supportPhone}</a>:<span>Contact details coming soon.</span>}{settings?.supportEmail&&<a href={'mailto:'+settings.supportEmail}>{settings.supportEmail}</a>}</div><div><b>Explore</b><Link to="/shop">All snacks</Link><Link to="/orders">Your orders</Link></div><small>© {new Date().getFullYear()} ZeroBite</small></footer></>
}
export function Guard({admin=false}){
 const {user,authLoading}=useStore();const loc=useLocation();
 if(authLoading)return <Loading/>;
 if(!user)return <Navigate to="/login" state={{from:loc.pathname}} replace/>;
 if(admin&&user.role!=='Admin')return <Navigate to="/" replace/>;
 return <Outlet/>;
}
export function ProductCard({product}){
 const {addCart,cart}=useStore();const image=product.image;
 return <article className="productcard"><Link to={'/products/'+product._id} className={'productimage '+(product.category.toLowerCase().includes('banana')?'banana':'crunch')}>{image?<img src={image} alt={product.name} loading="lazy"/>:<div className="pack"><div className="packlogo">zero<span>bite.</span></div><div className="packname">{product.name}</div><div className="packweight">{product.weight}</div></div>}</Link><div className="productinfo"><small className="muted">{product.category} · {product.weight}</small><Link className="productname" to={'/products/'+product._id}>{product.name}</Link><div className="row between"><b className="price">{money(product.pricePaise)}</b><button className="smallbtn" disabled={product.stock<=(cart[product._id]||0)} onClick={()=>addCart(product._id)}>{product.stock===0?'Sold out':cart[product._id]?'Add more +':'Add +'}</button></div></div></article>
}
export function Empty({title,children}){return <div className="empty"><Package size={36}/><h2>{title}</h2>{children}</div>}
