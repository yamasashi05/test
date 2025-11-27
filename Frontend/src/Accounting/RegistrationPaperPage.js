import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import RegistrationPaper from "./RegistrationPaper";
import axios from "axios";

export default function RegistrationPaperPage() {

    const { id } = useParams();

    const [data, setData] = useState({});
    const [items, setItems] = useState([]);
    const [company, setCompany] = useState({});

    useEffect(() => {
        if (!id) return;

        const token = localStorage.getItem("token");

        axios.get(`${process.env.REACT_APP_API_URL}/api/registration/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => {
                setData(res.data.data);
                setItems(res.data.items);
                setCompany(res.data.company);
            })
            .catch(err => {
                console.log("Error loading paper:", err);
            });

    }, [id]);

    return (
        <div>
            <RegistrationPaper
                data={data}
                items={items}
                company={company}
                copyType="original"
            />
        </div>
    );
}
