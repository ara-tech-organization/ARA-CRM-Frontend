import { useState } from "react";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, message, Modal, Switch, Button, Form } from "antd";
import axios from "axios";
import { MapPin, Building2, Edit, Trash2 } from "lucide-react";
import { DatePicker } from "antd";
import dayjs from "dayjs";

interface Client {
  _id: string;
  clientName: string;
  place: string;
  organisationType: string;
  address?: string;
  gstNumber?: string;
  onboardDate: string;
  status: "active" | "inactive";
  removalReason?: string;
}

export const ClientCard = ({ client }: { client: Client }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">(client.status);
  const [displayReason, setDisplayReason] = useState(client.removalReason || "");
  const [pendingStatus, setPendingStatus] = useState<"active" | "inactive">(client.status);
  const [clientData, setClientData] = useState<Client>(client);
  const [isDeleted, setIsDeleted] = useState(false); // For local deletion

  const [form] = Form.useForm();

  if (isDeleted) return null; // Hide card if deleted

  const showModal = (newStatus: "active" | "inactive") => {
    setPendingStatus(newStatus);
    setIsModalOpen(true);
  };

  const handleToggle = (checked: boolean) => {
    const newStatus = checked ? "active" : "inactive";
    showModal(newStatus);
  };

  const handleModalOk = async () => {
    if (!reason.trim()) {
      message.error("Please enter a reason.");
      return;
    }
    try {
      await axios.patch(`https://crm-server-upd.azurewebsites.net/api/clients/${client._id}/status`, {
        status: pendingStatus,
        reason: reason.trim(),
      });
      setStatus(pendingStatus);
      setDisplayReason(reason.trim());
      message.success(`Client marked as ${pendingStatus}.`);
      setIsModalOpen(false);
      setReason("");
    } catch (error) {
      console.error("Error updating client status:", error);
      message.error("Failed to update status.");
    }
  };

  const handleEditSave = async () => {
    try {
      const values = await form.validateFields();
      if (values.onboardDate) {
        values.onboardDate = values.onboardDate.toISOString();
      }
      const res = await axios.put(`https://crm-server-upd.azurewebsites.net/api/clients/${client._id}`, values);
      setClientData(res.data);
      message.success("Client details updated successfully!");
      setIsEditModalOpen(false);
    } catch (error) {
      console.error("Error updating client:", error);
      message.error("Failed to update client details.");
    }
  };

  const handleDeleteConfirm = async () => {
    try {
      await axios.delete(`https://crm-server-upd.azurewebsites.net/api/clients/${client._id}`);
      message.success("Client deleted successfully!");
      setIsDeleteModalOpen(false);
      setIsDeleted(true); // Hide the card locally
    } catch (error) {
      console.error("Error deleting client:", error);
      message.error("Failed to delete client.");
    }
  };

  return (
    <>
      <Card className="flex flex-col p-5 shadow-md border border-gray-100 rounded-xl bg-white hover:shadow-lg transition duration-300 space-y-4">
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-blue-700">
              <Building2 className="h-5 w-5" />
              {clientData.clientName}
            </CardTitle>
            <div className="flex items-center gap-2 mt-2">
              <Badge className="text-sm text-white bg-indigo-500">
                {clientData.organisationType}
              </Badge>
              <Badge
                className={`text-sm text-white ${
                  status === "active" ? "bg-green-500" : "bg-red-500"
                }`}
              >
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </Badge>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              type="text"
              icon={<Edit className="h-4 w-4" />}
              onClick={() => {
                form.setFieldsValue({
                  ...clientData,
                  onboardDate: clientData.onboardDate ? dayjs(clientData.onboardDate) : null,
                });
                setIsEditModalOpen(true);
              }}
            >
              Edit
            </Button>

            <Button
              type="text"
              danger
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => setIsDeleteModalOpen(true)}
            >
              Delete
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-gray-700 text-sm">
          <MapPin className="h-4 w-4 text-gray-500" />
          <span className="font-medium">{clientData.place}</span>
        </div>

        <div className="text-sm text-gray-500 font-medium">
          Onboarded on:{" "}
          <span className="text-gray-800">
            {clientData.onboardDate
              ? new Date(clientData.onboardDate).toLocaleDateString("en-IN", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })
              : "Unknown"}
          </span>
        </div>

        <div className="mt-2">
          <span className="text-sm font-medium text-gray-700 mr-2">Toggle Status:</span>
          <Switch
            checked={status === "active"}
            onChange={handleToggle}
            checkedChildren="Active"
            unCheckedChildren="Inactive"
          />
        </div>

        {displayReason && (
          <div className="mt-2 text-sm text-gray-600">
            <strong>Reason:</strong> {displayReason}
          </div>
        )}
      </Card>

      {/* Status Modal */}
      <Modal
        title={`Change status to "${pendingStatus}"`}
        open={isModalOpen}
        onOk={handleModalOk}
        onCancel={() => setIsModalOpen(false)}
        okText="Confirm"
        okButtonProps={{ danger: pendingStatus === "inactive" }}
      >
        <p>Please provide a reason:</p>
        <Input.TextArea
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Enter reason here..."
        />
      </Modal>

      {/* Edit Client Modal */}
      <Modal
        title="Edit Client Details"
        open={isEditModalOpen}
        onOk={handleEditSave}
        onCancel={() => setIsEditModalOpen(false)}
        okText="Save"
      >
        <Form form={form} layout="vertical">
          <Form.Item name="clientName" label="Client Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="place" label="Place" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="organisationType" label="Organisation Type" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="address" label="Address">
            <Input />
          </Form.Item>
          <Form.Item
            name="onboardDate"
            label="Onboarded Date"
            rules={[{ required: true, message: "Please select onboarded date" }]}
          >
            <DatePicker format="YYYY-MM-DD" className="w-full" />
          </Form.Item>
          <Form.Item name="gstNumber" label="GST Number">
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      {/* Delete Client Modal */}
      <Modal
        title="Confirm Delete"
        open={isDeleteModalOpen}
        onOk={handleDeleteConfirm}
        onCancel={() => setIsDeleteModalOpen(false)}
        okText="Yes, Delete"
        cancelText="No"
        okButtonProps={{ danger: true }}
      >
        <p>Are you sure you want to delete this client?</p>
      </Modal>
    </>
  );
};
