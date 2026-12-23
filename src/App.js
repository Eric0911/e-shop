import './style.css';
import React from 'react';
import Login from './pages/Login';
import Register from './pages/Register';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import Home from './pages/Home';
import MemberCenter from './pages/MemberCenter';
import Product from "./pages/Product";
import { Routes, Route } from 'react-router-dom';
import ScrollToTop from "./function/ScrollToTop";
import ContactUs from "./pages/ContactUs";
import OrderHistory from "./pages/OrderHistory";
import TrackList from "./pages/TrackList";
import Coupons from "./pages/Coupons";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
// 1. 引入你在 src/firebase.js 匯出的 db
import './function/FirebaseConfig'; 

function App() {
  return (
    <div className="App">
      <ScrollToTop />
      
      <Routes>
        <Route path="/" element={<Home />} >
          <Route path="/Login" element={<Login />} />
          <Route path="register" element={<Register />} />
        </Route>
        <Route path="/member" element={<MemberCenter />} />
        <Route path="/Product/:id" element={<Product />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/contact" element={<ContactUs />} />
        <Route path="/orders" element={<OrderHistory />} />
        <Route path="/tracklist" element={<TrackList />} />
        <Route path="/coupons" element={<Coupons />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
      </Routes>
    </div>
  );
}

export default App;