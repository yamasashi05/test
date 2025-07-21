//inspiration : https://cartzilla-react.createx.studio/contact
import { ReactTyped } from 'react-typed';
import '../../components/css/Main.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import { FaMapMarkerAlt, FaPhoneAlt, FaEnvelope, FaClock } from 'react-icons/fa';

function Contact() {
  return (
    <div className="contact-page bg-light py-5">
      <div className="container">
        <div className="row align-items-center mb-5">
          <div className="col-md-7">
            <h1 className="display-4 fw-bold">Contact us</h1>
            <p className="lead mt-3">Feel free to contact us and we will be happy to help you!</p>
          </div>
          <div className="col-md-5 d-flex justify-content-end">
            <img
              src="https://images.unsplash.com/photo-1519125323398-675f0ddb6308?auto=format&fit=crop&w=400&q=80"
              alt="Contact"
              className="img-fluid rounded"
              style={{ maxHeight: '220px', objectFit: 'cover' }}
            />
          </div>
        </div>
        <div className="row text-center g-4">
          <div className="col-md-3">
            <FaMapMarkerAlt size={32} className="mb-2 text-primary" />
            <h5 className="fw-bold mb-2">ที่ตั้งบริษัท</h5>
            <p className="mb-1">กรุงเทพมหานคร 10310</p>
            <p>677/5 ซอย ลาดพร้าว 48
แขวงสามเสนนอก เขตห้วยขวาง</p>
          </div>
          <div className="col-md-3">
            <FaPhoneAlt size={32} className="mb-2 text-primary" />
            <h5 className="fw-bold mb-2">โทร</h5>
            <p className="mb-1">Customers: 1 50 537 53 082</p>
            <p>โทรศัพท์: 1 50 537 53 000</p>
          </div>
          <div className="col-md-3">
            <FaEnvelope size={32} className="mb-2 text-primary" />
            <h5 className="fw-bold mb-2">Send a message</h5>
            <p className="mb-1">Customers: help@cartzilla.com</p>
            <p>Franchise: franchise@catzilla.com</p>
          </div>
          <div className="col-md-3">
            <FaClock size={32} className="mb-2 text-primary" />
            <h5 className="fw-bold mb-2">Working hours</h5>
            <p className="mb-1">Mon - Fri 8:00 - 18:00</p>
            <p>Sat - Sun 10:00 - 16:00</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Contact;
