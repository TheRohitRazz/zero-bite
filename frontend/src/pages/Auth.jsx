import React,{useState} from 'react';
import {Link,useNavigate,useLocation,useParams} from 'react-router-dom';
import {MailCheck,Leaf} from 'lucide-react';
import {useStore} from '../state';
import {api} from '../api';
import {ErrorBox} from '../components/UI';
function FormFrame({title,subtitle,children}){return <section className="authpage"><div className="authside"><Leaf size={40}/><h2>Good crunch.<br/>Good company.</h2><p>Your favourite local snacks, in just a few clicks.</p></div><div className="authform"><h1>{title}</h1><p className="muted">{subtitle}</p>{children}</div></section>}
export function Register(){
 const {setPendingSignup}=useStore(),navigate=useNavigate();const [form,setForm]=useState({name:'',email:'',password:''}),[error,setError]=useState(''),[busy,setBusy]=useState(false),[restart,setRestart]=useState(false);
 const field=k=>({value:form[k],onChange:e=>setForm({...form,[k]:e.target.value})});
 async function submit(e,resend=false){e.preventDefault();setBusy(true);setError('');try{await api(resend?'/auth/resend-otp':'/auth/register',{method:'POST',body:form});setPendingSignup({...form,email:form.email.trim().toLowerCase()});navigate('/otp-verification')}catch(e){setError(e.message);setRestart(e.status===409&&e.message.includes('pending'))}finally{setBusy(false)}}
 return <FormFrame title="Create your account" subtitle="Sign up to order from ZeroBite."><form onSubmit={submit}><label>Name<input autoComplete="name" required minLength={2} {...field('name')}/></label><label>Email<input type="email" autoComplete="email" required {...field('email')}/></label><label>Password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} required {...field('password')}/></label><ErrorBox error={error}/><button className="primary full" disabled={busy}>{busy?'Sending code…':'Sign up'}</button>{restart&&<button type="button" className="secondary full" onClick={e=>submit(e,true)} disabled={busy}>Restart pending signup / resend OTP</button>}</form><p>Already registered? <Link to="/login">Sign in</Link></p></FormFrame>
}
export function Verify(){
 const {pendingSignup,setPendingSignup,setUser}=useStore(),navigate=useNavigate();const [otp,setOtp]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function verify(e){e.preventDefault();setBusy(true);setError('');try{const r=await api('/auth/verify-otp',{method:'POST',body:{email:pendingSignup.email,password:pendingSignup.password,otp}});setUser(r.user);setPendingSignup(null);navigate('/',{replace:true})}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function resend(){setBusy(true);setError('');try{const r=await api('/auth/resend-otp',{method:'POST',body:pendingSignup});setMessage(r.message)}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <FormFrame title="Verify your email" subtitle={pendingSignup?'Enter the 5-digit code sent to '+pendingSignup.email+'.':'Your signup session has ended. Return to signup to restart verification.'}>{pendingSignup?<><MailCheck size={40} className="green"/><form onSubmit={verify}><label>Verification code<input className="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{5}" maxLength={5} required value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))}/></label><p className="small muted">Valid for 15 minutes.</p><ErrorBox error={error}/>{message&&<p className="notice success">{message}</p>}<button className="primary full" disabled={busy}>Verify email</button></form><button className="linkbutton" disabled={busy} onClick={resend}>Resend code</button></>:<Link className="primary" to="/register">Back to signup</Link>}</FormFrame>
}
export function Login(){
 const {setUser}=useStore(),navigate=useNavigate(),loc=useLocation();const [form,setForm]=useState({email:'',password:''}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){e.preventDefault();setBusy(true);try{const r=await api('/auth/login',{method:'POST',body:form});setUser(r.user);navigate(loc.state?.from?.startsWith('/')?loc.state.from:r.user.role==='Admin'?'/admin':'/',{replace:true})}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <FormFrame title="Welcome back" subtitle="Sign in to continue."><form onSubmit={submit}><label>Email<input required type="email" autoComplete="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Password<input required type="password" autoComplete="current-password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label><Link to="/forgot-password">Forgot password?</Link><ErrorBox error={error}/><button className="primary full" disabled={busy}>Sign in</button></form><p>New here? <Link to="/register">Create an account</Link></p></FormFrame>
}
export function Forgot(){
 const [email,setEmail]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e){e.preventDefault();setBusy(true);try{setMessage((await api('/auth/forgot-password',{method:'POST',body:{email}})).message)}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <FormFrame title="Forgot password?" subtitle="We'll send you a secure reset link."><form onSubmit={submit}><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><ErrorBox error={error}/>{message&&<p className="notice success">{message}</p>}<button className="primary full" disabled={busy}>Send reset link</button></form><Link to="/login">Back to sign in</Link></FormFrame>
}
export function Reset(){
 const {token}=useParams(),navigate=useNavigate(),{setUser}=useStore();const [password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e){e.preventDefault();setBusy(true);try{await api('/auth/reset-password/'+token,{method:'POST',body:{password}});setUser(null);navigate('/login',{replace:true})}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <FormFrame title="Set a new password" subtitle="Choose a strong password."><form onSubmit={submit}><label>New password<input type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)}/></label><ErrorBox error={error}/><button className="primary full" disabled={busy}>Reset password</button></form></FormFrame>
}
export function Account(){const {user}=useStore();return <section className="section narrow"><h1>My account</h1><div className="panel"><h2>{user.name}</h2><p>{user.email}</p><p className="green">Email verified</p><Link className="secondary" to="/orders">View my orders</Link><Link className="textlink" to="/forgot-password">Reset password</Link></div></section>}
