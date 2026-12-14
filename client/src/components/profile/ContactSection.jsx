import TextField from './TextField.jsx';

const fields = [
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'location', label: 'Location' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'github', label: 'GitHub' },
  { key: 'website', label: 'Website' },
];

export default function ContactSection({ name, contact, onNameChange, onContactChange }) {
  return (
    <section className="card profile-section">
      <h2>Contact</h2>
      <TextField label="Full name" value={name} onChange={onNameChange} />
      <div className="grid-2">
        {fields.map((field) => (
          <TextField
            key={field.key}
            label={field.label}
            type={field.type}
            value={contact[field.key]}
            onChange={(value) => onContactChange({ ...contact, [field.key]: value })}
          />
        ))}
      </div>
    </section>
  );
}
