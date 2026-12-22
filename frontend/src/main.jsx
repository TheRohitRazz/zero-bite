import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Routes,Route,Link} from 'react-router-dom';
import {StateProvider} from './state';
import {Layout,Guard,Empty} from './components/UI';
import {Home,Shop,ProductPage,Cart} from './pages/Store';
import {Register,Verify,Login,Forgot,Reset,Account} from './pages/Auth';
import {Checkout,Orders,OrderDetail} from './pages/Orders';
import {AdminLayout,Dashboard,Products,ProductEditor,Customers,ManageOrders,ManageOrder,DeliverySettings} from './admin/Admin';
import './styles.css';
function App(){return <BrowserRouter><StateProvider><Routes><Route element={<Layout/>}>
 <Route index element={<Home/>}/><Route path="shop" element={<Shop/>}/><Route path="products/:id" element={<ProductPage/>}/><Route path="cart" element={<Cart/>}/>
 <Route path="register" element={<Register/>}/><Route path="otp-verification" element={<Verify/>}/><Route path="login" element={<Login/>}/><Route path="forgot-password" element={<Forgot/>}/><Route path="reset-password/:token" element={<Reset/>}/>
 <Route element={<Guard/>}><Route path="checkout" element={<Checkout/>}/><Route path="orders" element={<Orders/>}/><Route path="orders/:id" element={<OrderDetail/>}/><Route path="account" element={<Account/>}/></Route>
 <Route element={<Guard admin/>}><Route path="admin" element={<AdminLayout/>}><Route index element={<Dashboard/>}/><Route path="products" element={<Products/>}/><Route path="products/new" element={<ProductEditor/>}/><Route path="products/:id/edit" element={<ProductEditor/>}/><Route path="users" element={<Customers/>}/><Route path="orders" element={<ManageOrders/>}/><Route path="orders/:id" element={<ManageOrder/>}/><Route path="payments" element={<ManageOrders payments/>}/><Route path="delivery" element={<DeliverySettings/>}/></Route></Route>
 <Route path="*" element={<Empty title="Page not found"><Link to="/">Back to home</Link></Empty>}/>
 </Route></Routes></StateProvider></BrowserRouter>}
createRoot(document.getElementById('root')).render(<App/>);
