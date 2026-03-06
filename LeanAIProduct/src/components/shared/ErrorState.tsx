export const ErrorState = ({ message }: { message: string }) => (
  <div className="alert alert-danger">
    <strong>Integration error:</strong> {message}
  </div>
);
