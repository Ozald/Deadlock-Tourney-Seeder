import Modal from './Modal';

function ManualPlayerAdder({ isOpen, onClose, inputPlayer, onInputPlayerChange, onSubmit }) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
        >
                        <h2>Add a Player</h2>
            <form className="dl-form" onSubmit={onSubmit}>
                <label className="dl-field">
                    <span className="dl-field-label">Steam account ID (SteamID32)</span>
                    <input
                        className="dl-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        pattern="[0-9]{1,10}"
                        maxLength={10}
                        value={inputPlayer.accountIdInput}
                        onChange={(event) => onInputPlayerChange('accountIdInput', event.target.value)}
                        aria-describedby="account-id-help"
                        required
                        autoFocus
                    />
                </label>
                <p id="account-id-help" className="dl-field-help">
                    Enter the player's numeric 32-bit account ID, not their SteamID64.
                    This is the same as their friend code.
                </p>
                <button type="submit" className="dl-button" disabled={inputPlayer.isAddingPlayer}>
                    {inputPlayer.isAddingPlayer ? 'Adding player...' : 'Add player'}
                </button>
            </form>
            {inputPlayer.errorMessage && <p role="alert" className="dl-error">{inputPlayer.errorMessage}</p>}
        </Modal>
    )
}

export default ManualPlayerAdder;
