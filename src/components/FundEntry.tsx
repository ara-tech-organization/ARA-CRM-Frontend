import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import { ToastAction } from "@/components/ui/toast";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable"; // ✅ default import
import "jspdf-autotable";

const FundEntry = () => {
  
  const [clients, setClients] = useState([]);
  const [selectedClient, setSelectedClient] = useState("");
  const [fundData, setFundData] = useState([]);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const stopToastRef = useRef({});

  // Export table data to Excel
  // ✅ Export to Excel
  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      fundData.map((entry) => ({
        Client: entry.name,
        "Morning Balance (Meta)": entry.morningBalanceMeta,
        "Morning Balance (Google)": entry.morningBalanceGoogle,
        "Evening Balance (Meta)": entry.eveningBalanceMeta,
        "Evening Balance (Google)": entry.eveningBalanceGoogle,
        "Fund Added": entry.fundAdded ? "Yes" : "No",
        "Meta Amount": entry.metaAmount,
        "Meta Payment Mode": entry.metaPaymentMode,
        "Meta Payment Details": entry.metaPaymentDetails,
        "Google Amount": entry.googleAmount,
        "Google Payment Mode": entry.googlePaymentMode,
        "Google Payment Details": entry.googlePaymentDetails,
        "Total Amount Added": entry.totalAmountAdded,
      }))
    );

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "FundEntries");
    XLSX.writeFile(wb, `FundEntries_${selectedDate}.xlsx`);
  };

  // ✅ Export to PDF
  const exportToPDF = () => {
    const doc = new jsPDF();

    const tableColumn = [
      "Client",
      "Morning Meta",
      "Morning Google",
      "Evening Meta",
      "Evening Google",
      "Fund Added",
      "Meta Amount",
      "Meta Payment Mode",
      "Meta Payment Details",
      "Google Amount",
      "Google Payment Mode",
      "Google Payment Details",
      "Total Added",
    ];

    const tableRows = fundData.map((entry) => [
      entry.name,
      entry.morningBalanceMeta,
      entry.morningBalanceGoogle,
      entry.eveningBalanceMeta,
      entry.eveningBalanceGoogle,
      entry.fundAdded ? "Yes" : "No",
      entry.metaAmount,
      entry.metaPaymentMode,
      entry.metaPaymentDetails,
      entry.googleAmount,
      entry.googlePaymentMode,
      entry.googlePaymentDetails,
      entry.totalAmountAdded,
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 20,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [0, 123, 255] },
    });

    doc.save(`FundEntries_${selectedDate}.pdf`);
  };

  // ✅ Fetch clients initially
  useEffect(() => {
    const fetchClients = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/clients");
        setClients(res.data);

        // initialize blank data
        setFundData(
          res.data.map((client) => ({
            clientId: client._id,
            name: client.clientName,
            morningBalanceMeta: "",
            morningBalanceGoogle: "",
            eveningBalanceMeta: "",
            eveningBalanceGoogle: "",
            fundAdded: false,
            metaAmount: "",
            metaPaymentMode: "",
            metaPaymentDetails: "",
            googleAmount: "",
            googlePaymentMode: "",
            googlePaymentDetails: "",
            totalAmountAdded: "",
          }))
        );
      } catch (err) {
        console.error("Error fetching clients:", err);
      }
    };
    fetchClients();
  }, []);

  // ✅ Fetch fund data whenever date changes
  const fetchFundEntries = async () => {
    if (!clients.length || !selectedDate) return;

    try {
      const res = await axios.get(
        `http://localhost:5000/api/funds?date=${selectedDate}`
      );
      const existing = res.data;

      const merged = clients.map((client) => {
        const found = existing.find(
          (item) => item.clientId?._id === client._id
        );

        return {
          clientId: client._id,
          name: client.clientName,
          morningBalanceMeta: found?.morningBalance?.meta || "",
          morningBalanceGoogle: found?.morningBalance?.google || "",
          eveningBalanceMeta: found?.eveningBalance?.meta || "",
          eveningBalanceGoogle: found?.eveningBalance?.google || "",
          fundAdded: found?.fundAdded || false,
          metaAmount: found?.metaAmount || "",
          metaPaymentMode: found?.metaPaymentMode || "",
          metaPaymentDetails: found?.metaPaymentDetails || "",
          googleAmount: found?.googleAmount || "",
          googlePaymentMode: found?.googlePaymentMode || "",
          googlePaymentDetails: found?.googlePaymentDetails || "",
          totalAmountAdded: found?.totalAmountAdded || "",
        };
      });

      setFundData(merged);
    } catch (err) {
      console.error("Error fetching fund entries:", err);
    }
  };

  useEffect(() => {
    fetchFundEntries();
  }, [clients, selectedDate]);


  // ✅ Handle input change
  const handleInputChange = (index, field, value) => {
    const updated = [...fundData];
    updated[index][field] = value;
    setFundData(updated);
  };

  // ✅ Low balance alert (unchanged, just more reliable timing)
  useEffect(() => {
    const interval = setInterval(() => {
      fundData.forEach((entry) => {
        const clientId = entry.clientId;

        if (stopToastRef.current[clientId]) return;

        const lowMeta =
          (entry.morningBalanceMeta &&
            Number(entry.morningBalanceMeta) < 1000) ||
          (entry.eveningBalanceMeta &&
            Number(entry.eveningBalanceMeta) < 1000);
        const lowGoogle =
          (entry.morningBalanceGoogle &&
            Number(entry.morningBalanceGoogle) < 1000) ||
          (entry.eveningBalanceGoogle &&
            Number(entry.eveningBalanceGoogle) < 1000);

        if (lowMeta || lowGoogle) {
          toast({
            title: "⚠️ Low Balance Alert",
            description: `Client: ${entry.name} — ${lowMeta ? "Meta" : ""
              } ${lowMeta && lowGoogle ? "and " : ""}${lowGoogle ? "Google" : ""
              } balance is below ₹1000. Please add funds.`,
            duration: Infinity,
            action: (
              <>
                <ToastAction
                  altText="OK, I will update"
                  onClick={() => {
                    stopToastRef.current[clientId] = true;
                  }}
                >
                  OK, I will update
                </ToastAction>
                <ToastAction altText="Cancel">Cancel</ToastAction>
              </>
            ),
          });
        }
      });
    }, 120000); // every 2 minutes

    return () => clearInterval(interval);
  }, [fundData]);

  // ✅ Save entries (with selected date)
  const handleSave = async () => {
    try {
      const payload = {
        date: selectedDate, // important!
        entries: fundData.map((entry) => ({
          clientId: entry.clientId,
          morningBalanceMeta: entry.morningBalanceMeta || 0,
          eveningBalanceMeta: entry.eveningBalanceMeta || 0,
          morningBalanceGoogle: entry.morningBalanceGoogle || 0,
          eveningBalanceGoogle: entry.eveningBalanceGoogle || 0,
          fundAdded: entry.fundAdded || false,
          metaAmount: entry.metaAmount || 0,
          metaPaymentMode: entry.metaPaymentMode || "",
          metaPaymentDetails: entry.metaPaymentDetails || "",
          googleAmount: entry.googleAmount || 0,
          googlePaymentMode: entry.googlePaymentMode || "",
          googlePaymentDetails: entry.googlePaymentDetails || "",
          totalAmountAdded: entry.totalAmountAdded || 0,
        })),
      };

      await axios.post("http://localhost:5000/api/funds/save", payload);

      toast({
        title: "✅ Success",
        description: `Fund entries saved for ${selectedDate}`,
      });
    } catch (err) {
      console.error("Error saving fund entries:", err);
      toast({
        title: "❌ Error",
        description: "Failed to save fund entries.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="shadow-lg border border-gray-100 bg-white/80 backdrop-blur">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-2xl font-semibold text-gray-800">
            Fund Entry —{" "}
            <span className="text-blue-600">
              {new Date(selectedDate).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </span>
          </CardTitle>

          <div className="flex items-center space-x-4 mb-4">
            <label className="font-medium text-gray-700">Filter by Client:</label>
            <select
              className="border rounded-md p-2"
              value={selectedClient}
              onChange={(e) => setSelectedClient(e.target.value)}
            >
              <option value="">All Clients</option>
              {clients.map((client) => (
                <option key={client._id} value={client._id}>
                  {client.clientName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <label className="font-medium text-gray-700">Select Date:</label>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-48"
            />
          </div>

          <div className="flex space-x-2 mb-4">
            <Button onClick={exportToExcel} className="bg-green-600 hover:bg-green-700 text-white">
              Export Excel
            </Button>
            <Button onClick={exportToPDF} className="bg-red-600 hover:bg-red-700 text-white">
              Export PDF
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto">
          <table className="min-w-full border text-sm">
            <thead className="bg-blue-600 text-white">
              <tr>
                <th className="p-3 border">Client</th>
                <th className="p-3 border">Morning Balance (Meta)</th>
                <th className="p-3 border">Morning Balance (Google)</th>
                <th className="p-3 border">Evening Balance (Meta)</th>
                <th className="p-3 border">Evening Balance (Google)</th>
                <th className="p-3 border">Fund Added (Y/N)</th>
                <th className="p-3 border">Meta Amount</th>
                <th className="p-3 border">Meta Payment (Mode + Details)</th>
                <th className="p-3 border">Google Amount</th>
                <th className="p-3 border">Google Payment (Mode + Details)</th>
                <th className="p-3 border">Total Amount Added</th>
              </tr>
            </thead>

            <tbody className="bg-white">
              {fundData
                .filter((entry) => !selectedClient || entry.clientId === selectedClient)
                .map((entry, index) => (
                  <tr key={entry.clientId}
                    className={`hover:bg-gray-50 ${(entry.morningBalanceMeta &&
                      Number(entry.morningBalanceMeta) < 1000) ||
                      (entry.eveningBalanceMeta &&
                        Number(entry.eveningBalanceMeta) < 1000) ||
                      (entry.morningBalanceGoogle &&
                        Number(entry.morningBalanceGoogle) < 1000) ||
                      (entry.eveningBalanceGoogle &&
                        Number(entry.eveningBalanceGoogle) < 1000)
                      ? "bg-red-100"
                      : "bg-white"
                      }`}
                  >
                    <td className="p-2 border font-medium">{entry.name}</td>
                    <td className="p-2 border">
                      <Input
                        type="number"
                        value={entry.morningBalanceMeta}
                        onChange={(e) =>
                          handleInputChange(
                            index,
                            "morningBalanceMeta",
                            e.target.value
                          )
                        }
                      />
                    </td>
                    <td className="p-2 border">
                      <Input
                        type="number"
                        value={entry.morningBalanceGoogle}
                        onChange={(e) =>
                          handleInputChange(
                            index,
                            "morningBalanceGoogle",
                            e.target.value
                          )
                        }
                      />
                    </td>
                    <td className="p-2 border">
                      <Input
                        type="number"
                        value={entry.eveningBalanceMeta}
                        onChange={(e) =>
                          handleInputChange(
                            index,
                            "eveningBalanceMeta",
                            e.target.value
                          )
                        }
                      />
                    </td>
                    <td className="p-2 border">
                      <Input
                        type="number"
                        value={entry.eveningBalanceGoogle}
                        onChange={(e) =>
                          handleInputChange(
                            index,
                            "eveningBalanceGoogle",
                            e.target.value
                          )
                        }
                      />
                    </td>
                    <td className="p-2 border text-center">
                      <input
                        type="checkbox"
                        checked={entry.fundAdded}
                        onChange={(e) =>
                          handleInputChange(index, "fundAdded", e.target.checked)
                        }
                      />
                    </td>

                    {/* Meta Payment */}
                    <td className="p-2 border">
                      <Input
                        type="number"
                        value={entry.metaAmount}
                        onChange={(e) =>
                          handleInputChange(index, "metaAmount", e.target.value)
                        }
                      />
                    </td>
                    <td className="p-2 border">
                      <select
                        className="border rounded-md p-2 w-full"
                        value={entry.metaPaymentMode}
                        onChange={(e) =>
                          handleInputChange(index, "metaPaymentMode", e.target.value)
                        }
                      >
                        <option value="">Select</option>
                        <option value="Card">Card</option>
                        <option value="Scan">QR Code</option>
                        <option value="Net Banking">Net Banking</option>
                      </select>
                      {entry.metaPaymentMode && (
                        <Input
                          className="mt-1"
                          placeholder={
                            entry.metaPaymentMode === "Card"
                              ? "Enter Card Number"
                              : entry.metaPaymentMode === "Scan"
                                ? "Enter UPI ID"
                                : "Enter Reference ID"
                          }
                          value={entry.metaPaymentDetails || ""}
                          onChange={(e) =>
                            handleInputChange(
                              index,
                              "metaPaymentDetails",
                              e.target.value
                            )
                          }
                        />
                      )}
                    </td>

                    {/* Google Payment */}
                    <td className="p-2 border">
                      <Input
                        type="number"
                        value={entry.googleAmount}
                        onChange={(e) =>
                          handleInputChange(index, "googleAmount", e.target.value)
                        }
                      />
                    </td>
                    <td className="p-2 border">
                      <select
                        className="border rounded-md p-2 w-full"
                        value={entry.googlePaymentMode}
                        onChange={(e) =>
                          handleInputChange(index, "googlePaymentMode", e.target.value)
                        }
                      >
                        <option value="">Select</option>
                        <option value="Card">Card</option>
                        <option value="Scan">QR Code</option>
                        <option value="Net Banking">Net Banking</option>
                      </select>
                      {entry.googlePaymentMode && (
                        <Input
                          className="mt-1"
                          placeholder={
                            entry.googlePaymentMode === "Card"
                              ? "Enter Card Number"
                              : entry.googlePaymentMode === "Scan"
                                ? "Enter UPI ID"
                                : "Enter Reference ID"
                          }
                          value={entry.googlePaymentDetails || ""}
                          onChange={(e) =>
                            handleInputChange(
                              index,
                              "googlePaymentDetails",
                              e.target.value
                            )
                          }
                        />
                      )}
                    </td>

                    <td className="p-2 border">
                      <Input
                        type="number"
                        value={entry.totalAmountAdded}
                        onChange={(e) =>
                          handleInputChange(
                            index,
                            "totalAmountAdded",
                            e.target.value
                          )
                        }
                      />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end mt-6">
          <Button
            onClick={handleSave}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            Save Fund Entries
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default FundEntry;
