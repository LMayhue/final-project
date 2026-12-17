import { STORE } from "../utils/storeInfo";

// The store's opening hours as a small table, shared by Home and Contact.
function StoreHours() {
  return (
    <table className="store-hours">
      <tbody>
        {STORE.hours.map((row) => (
          <tr key={row.days}>
            <th scope="row">{row.days}</th>
            <td>{row.time}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default StoreHours;
